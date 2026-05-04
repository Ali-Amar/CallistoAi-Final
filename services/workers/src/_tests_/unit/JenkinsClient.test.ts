jest.mock('axios', () => {
  const create = jest.fn();
  return {
    __esModule: true,
    default: { create },
    create,
  };
});

jest.mock('../../utils/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  },
}));

import axios from 'axios';
import { JenkinsClient } from '../../jenkins/JenkinsClient';

describe('JenkinsClient', () => {
  let axiosInstance: any;

  beforeEach(() => {
    axiosInstance = {
      get: jest.fn(),
      post: jest.fn(),
      interceptors: {
        request: { use: jest.fn() },
        response: { use: jest.fn() },
      },
    };
    (axios.create as jest.Mock).mockReturnValue(axiosInstance);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('triggers a build with parameters and a CSRF crumb', async () => {
    axiosInstance.get.mockResolvedValueOnce({
      data: { crumb: 'crumb-123', crumbRequestField: 'Jenkins-Crumb' },
    });
    axiosInstance.post.mockResolvedValueOnce({
      status: 201,
      headers: { location: 'http://jenkins/queue/item/42/' },
    });

    const client = new JenkinsClient({
      url: 'http://jenkins',
      username: 'admin',
      apiToken: 'secret',
    });

    const queueUrl = await client.triggerBuild({
      jobName: 'My Job',
      parameters: { branch: 'main' },
      token: 'build-token',
    });

    expect(queueUrl).toBe('http://jenkins/queue/item/42/');
    expect(axiosInstance.post).toHaveBeenCalledWith(
      '/job/My%20Job/buildWithParameters',
      expect.stringContaining('branch=main'),
      expect.objectContaining({
        headers: expect.objectContaining({
          'Jenkins-Crumb': 'crumb-123',
          'Content-Type': 'application/x-www-form-urlencoded',
        }),
      })
    );
  });

  it('returns null when a build is not found', async () => {
    axiosInstance.get.mockRejectedValueOnce({ response: { status: 404 } });

    const client = new JenkinsClient({
      url: 'http://jenkins',
      username: 'admin',
      apiToken: 'secret',
    });

    await expect(client.getBuildStatus('My Job', 7)).resolves.toBeNull();
  });

  it('parses queue item status and tolerates transient 404s', async () => {
    axiosInstance.get.mockRejectedValueOnce({ response: { status: 404 } });

    const client = new JenkinsClient({
      url: 'http://jenkins',
      username: 'admin',
      apiToken: 'secret',
    });

    await expect(client.getQueueItemStatus('http://jenkins/queue/item/7/')).resolves.toEqual({
      cancelled: false,
      stuck: false,
    });
  });

  it('reports health when Jenkins responds successfully', async () => {
    axiosInstance.get.mockResolvedValueOnce({ status: 200, data: {} });

    const client = new JenkinsClient({
      url: 'http://jenkins',
      username: 'admin',
      apiToken: 'secret',
    });

    await expect(client.healthCheck()).resolves.toBe(true);
  });

  it('returns a completed build status from polling', async () => {
    const client = new JenkinsClient({
      url: 'http://jenkins',
      username: 'admin',
      apiToken: 'secret',
    });

    jest.spyOn(client, 'getBuildStatus').mockResolvedValueOnce({
      id: 7,
      result: 'SUCCESS',
      building: false,
      duration: 5000,
      timestamp: 1714348800000,
      url: 'http://jenkins/job/My%20Job/7/',
    });

    await expect(client.pollBuildCompletion('My Job', 7, 1000)).resolves.toMatchObject({
      id: 7,
      result: 'SUCCESS',
    });
  });
});