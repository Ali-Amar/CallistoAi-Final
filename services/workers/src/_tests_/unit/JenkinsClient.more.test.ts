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

describe('JenkinsClient (more cases)', () => {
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
    jest.clearAllMocks();
  });

  it('triggers a build without parameters using /build endpoint', async () => {
    axiosInstance.get.mockResolvedValueOnce({ data: { crumb: 'c', crumbRequestField: 'Jenkins-Crumb' } });
    axiosInstance.post.mockResolvedValueOnce({ status: 201, headers: { location: 'http://jenkins/queue/item/1/' } });

    const client = new JenkinsClient({ url: 'http://jenkins', username: 'u', apiToken: 't' });
    const queueUrl = await client.triggerBuild({ jobName: 'My Job' });

    expect(queueUrl).toContain('/queue/item/');
    expect(axiosInstance.post).toHaveBeenCalledWith(
      '/job/My%20Job/build',
      '',
      expect.objectContaining({ headers: expect.objectContaining({ 'Content-Type': 'application/x-www-form-urlencoded' }) })
    );
  });

  it('continues when crumb issuer is not available (CSRF disabled)', async () => {
    axiosInstance.get.mockRejectedValueOnce({ response: { status: 404 }, config: { url: '/crumbIssuer/api/json' } });
    axiosInstance.post.mockResolvedValueOnce({ status: 201, headers: { location: 'http://jenkins/queue/item/2/' } });

    const client = new JenkinsClient({ url: 'http://jenkins', username: 'u', apiToken: 't' });
    await expect(client.triggerBuild({ jobName: 'Job' })).resolves.toContain('/queue/item/');
  });

  it('includes token in form body when provided', async () => {
    axiosInstance.get.mockResolvedValueOnce({ data: { crumb: 'c', crumbRequestField: 'Jenkins-Crumb' } });
    axiosInstance.post.mockResolvedValueOnce({ status: 201, headers: { location: 'http://jenkins/queue/item/3/' } });

    const client = new JenkinsClient({ url: 'http://jenkins', username: 'u', apiToken: 't' });
    await client.triggerBuild({ jobName: 'Job', token: 'build-token' });

    const body = axiosInstance.post.mock.calls[0]?.[1] as string;
    expect(body).toContain('token=build-token');
  });

  it('returns queue status with build number when executable is present', async () => {
    axiosInstance.get.mockResolvedValueOnce({ data: { executable: { number: 7 }, cancelled: false, stuck: false } });
    const client = new JenkinsClient({ url: 'http://jenkins', username: 'u', apiToken: 't' });

    await expect(client.getQueueItemStatus('http://jenkins/queue/item/42/')).resolves.toEqual({
      buildNumber: 7,
      cancelled: false,
      stuck: false,
    });
  });

  it('returns safe defaults on queue item 500 errors', async () => {
    axiosInstance.get.mockRejectedValueOnce({ response: { status: 500 } });
    const client = new JenkinsClient({ url: 'http://jenkins', username: 'u', apiToken: 't' });

    await expect(client.getQueueItemStatus('http://jenkins/queue/item/99/')).resolves.toEqual({
      cancelled: false,
      stuck: false,
    });
  });

  it('pollBuildCompletion returns when build is completed', async () => {
    const client = new JenkinsClient({ url: 'http://jenkins', username: 'u', apiToken: 't' });

    jest.spyOn(client, 'getBuildStatus').mockResolvedValueOnce({
      id: 1,
      result: 'SUCCESS',
      building: false,
      duration: 1,
      timestamp: Date.now(),
      url: 'http://jenkins/job/Job/1/',
    });
    jest.spyOn(client as any, 'sleep').mockResolvedValue(undefined);

    await expect(client.pollBuildCompletion('Job', 1, 1000)).resolves.toMatchObject({ result: 'SUCCESS', building: false });
  });

  it('pollBuildCompletion times out when build never completes', async () => {
    const client = new JenkinsClient({ url: 'http://jenkins', username: 'u', apiToken: 't' });

    jest.spyOn(client, 'getBuildStatus').mockResolvedValue({
      id: 1,
      result: null,
      building: true,
      duration: 1,
      timestamp: Date.now(),
      url: 'http://jenkins/job/Job/1/',
    });
    jest.spyOn(client as any, 'sleep').mockResolvedValue(undefined);

    await expect(client.pollBuildCompletion('Job', 1, 1)).rejects.toThrow(/timeout/i);
  });

  it('getTestReport returns null on 404', async () => {
    axiosInstance.get.mockRejectedValueOnce({ response: { status: 404 } });
    const client = new JenkinsClient({ url: 'http://jenkins', username: 'u', apiToken: 't' });

    await expect(client.getTestReport('Job', 7)).resolves.toBeNull();
  });

  it('getTestReport parses totals from Jenkins payload', async () => {
    axiosInstance.get.mockResolvedValueOnce({
      data: {
        totalCount: 10,
        failCount: 2,
        skipCount: 1,
        duration: 3.3,
        suites: [{ name: 'suite', cases: [], duration: 1, failCount: 1, skipCount: 0 }],
      },
    });
    const client = new JenkinsClient({ url: 'http://jenkins', username: 'u', apiToken: 't' });

    const report = await client.getTestReport('Job', 7);
    expect(report).not.toBeNull();
    expect(report?.total).toBe(10);
    expect(report?.failed).toBe(2);
    expect(report?.skipped).toBe(1);
  });

  it('getJobInfo returns the full job payload', async () => {
    axiosInstance.get.mockResolvedValueOnce({
      data: { name: 'Job', color: 'blue', lastBuild: { number: 3 } },
    });

    const client = new JenkinsClient({ url: 'http://jenkins', username: 'u', apiToken: 't' });
    await expect(client.getJobInfo('Job')).resolves.toEqual({ name: 'Job', color: 'blue', lastBuild: { number: 3 } });
  });

  it('jobExists returns false on 404 and true for a healthy job', async () => {
    axiosInstance.get
      .mockRejectedValueOnce({ response: { status: 404 } })
      .mockResolvedValueOnce({ status: 200, data: { name: 'Job' } });

    const client = new JenkinsClient({ url: 'http://jenkins', username: 'u', apiToken: 't' });

    await expect(client.jobExists('Missing')).resolves.toBe(false);
    await expect(client.jobExists('Job')).resolves.toBe(true);
  });

  it('healthCheck returns false when Jenkins responds with an error', async () => {
    axiosInstance.get.mockRejectedValueOnce(new Error('offline'));

    const client = new JenkinsClient({ url: 'http://jenkins', username: 'u', apiToken: 't' });

    await expect(client.healthCheck()).resolves.toBe(false);
  });
});

