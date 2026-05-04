/**
 * Integrated Pipeline Component
 * Build → Test → Deploy workflow for downloaded projects
 */

import React, { useState, useEffect, useCallback } from 'react';
import { apiClient } from '../../api/client';
import {
  Play,
  Settings,
  TestTube2,
  Rocket,
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';

interface PipelineStage {
  stage: string;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'skipped';
  startTime?: string;
  endTime?: string;
  result?: Record<string, unknown>;
  error?: string;
}

interface PipelineExecution {
  pipelineId: string;
  projectId: string;
  status: 'initializing' | 'running' | 'completed' | 'failed';
  stages: {
    build: PipelineStage;
    test: PipelineStage;
    deploy: PipelineStage;
  };
  metadata: {
    buildTaskId?: string;
    testTaskId?: string;
    deployTaskId?: string;
    deploymentUrl?: string;
  };
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

interface Project {
  projectId: string;
  repoUrl: string;
  owner: string;
  repo: string;
  status: string;
}

const IntegratedPipeline: React.FC = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>('');
  const [serviceName, setServiceName] = useState<string>('');
  const [environment, setEnvironment] = useState<'development' | 'staging' | 'production'>('development');
  const [testType, setTestType] = useState<'unit' | 'integration' | 'e2e' | 'performance' | 'security'>('unit');
  const [platform, setPlatform] = useState<'kubernetes' | 'docker' | 'cloud-run'>('docker');
  const [ddnsEnabled, setDdnsEnabled] = useState<boolean>(true);
  const [ddnsSubdomain, setDdnsSubdomain] = useState<string>('');
  const [secureMode, setSecureMode] = useState<boolean>(true);
  const [enableTest, setEnableTest] = useState<boolean>(true);
  const [enableDeploy, setEnableDeploy] = useState<boolean>(true);
  const [notification, setNotification] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  
  const [currentPipeline, setCurrentPipeline] = useState<PipelineExecution | null>(null);
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [pollingInterval, setPollingInterval] = useState<NodeJS.Timeout | null>(null);

  const fetchProjects = useCallback(async () => {
    try {
      const response = await apiClient.get('/projects/list');
      setProjects(response.data.projects || []);
    } catch (error) {
      console.error('Failed to fetch projects:', error);
    }
  }, []);

  useEffect(() => {
    fetchProjects();
    
    // Refresh projects every 3 seconds to pick up newly downloaded projects
    const refreshInterval = setInterval(() => {
      fetchProjects();
    }, 3000);
    
    return () => {
      clearInterval(refreshInterval);
      if (pollingInterval) clearInterval(pollingInterval);
    };
  }, [fetchProjects, pollingInterval]);

  const executePipeline = async () => {
    if (!selectedProject) {
      setNotification({ type: 'error', message: 'Please select a project' });
      return;
    }
    if (!serviceName) {
      setNotification({ type: 'error', message: 'Please enter a service name' });
      return;
    }

    try {
      setIsExecuting(true);
      
      const payload = {
        projectId: selectedProject,
        buildConfig: {
          serviceName,
          environment,
          credentials: {}, // Can add Jenkins credentials here
        },
        testConfig: enableTest ? {
          testType,
          testFolder: 'tests',
        } : undefined,
        deployConfig: enableDeploy ? {
          platform,
          region: 'us-central1',
          replicas: 1,
          ddnsEnabled,
          ddnsSubdomain: ddnsSubdomain || serviceName,
          secureMode,
        } : undefined,
      };

      const response = await apiClient.post('/pipeline/execute', payload);
      const { pipelineId } = response.data;

      setNotification({ type: 'success', message: 'Pipeline started successfully!' });
      
      // Start polling for status
      startStatusPolling(pipelineId);
      
    } catch (error) {
      console.error('Pipeline execution failed:', error);
      const errorMsg = (error as { response?: { data?: { error?: string } } })?.response?.data?.error || 'Failed to execute pipeline';
      setNotification({ type: 'error', message: errorMsg });
      setIsExecuting(false);
    }
  };

  const startStatusPolling = (pipelineId: string) => {
    // Initial fetch
    fetchPipelineStatus(pipelineId);

    // Poll every 2 seconds
    const interval = setInterval(() => {
      fetchPipelineStatus(pipelineId);
    }, 2000);

    setPollingInterval(interval);
  };

  const fetchPipelineStatus = async (pipelineId: string) => {
    try {
      const response = await apiClient.get(`/pipeline/${pipelineId}/status`);
      const pipeline: PipelineExecution = response.data;

      setCurrentPipeline(pipeline);

      // Stop polling if pipeline is completed or failed
      if (pipeline.status === 'completed' || pipeline.status === 'failed') {
        if (pollingInterval) {
          clearInterval(pollingInterval);
          setPollingInterval(null);
        }
        setIsExecuting(false);

        if (pipeline.status === 'completed') {
          setNotification({ type: 'success', message: 'Pipeline completed successfully!' });
        } else {
          setNotification({ type: 'error', message: 'Pipeline failed' });
        }
      }
    } catch (error) {
      console.error('Failed to fetch pipeline status:', error);
    }
  };

  const getStageIcon = (stage: PipelineStage) => {
    const iconStyle = { size: 40 };
    
    if (stage.status === 'completed') {
      return <CheckCircle {...iconStyle} style={{ color: '#4caf50' }} />;
    }
    if (stage.status === 'failed') {
      return <XCircle {...iconStyle} style={{ color: '#f44336' }} />;
    }
    if (stage.status === 'running') {
      return <Loader2 {...iconStyle} style={{ color: '#2196f3' }} className="rotating" />;
    }
    if (stage.status === 'skipped') {
      return <Clock {...iconStyle} style={{ color: '#9e9e9e' }} />;
    }
    return <Clock {...iconStyle} style={{ color: '#bdbdbd' }} />;
  };

  const getStageColor = (stage: PipelineStage) => {
    if (stage.status === 'completed') return '#4caf50';
    if (stage.status === 'failed') return '#f44336';
    if (stage.status === 'running') return '#2196f3';
    if (stage.status === 'skipped') return '#9e9e9e';
    return '#e0e0e0';
  };

  const getDuration = (startTime?: string, endTime?: string) => {
    if (!startTime) return '-';
    const start = new Date(startTime).getTime();
    const end = endTime ? new Date(endTime).getTime() : Date.now();
    const durationMs = end - start;
    const seconds = Math.floor(durationMs / 1000);
    return `${seconds}s`;
  };

  return (
    <div className="integrated-pipeline-container">
      <style>{`
        .integrated-pipeline-container {
          padding: 20px;
          background: #ffffff;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.1);
        }
        .pipeline-header {
          display: flex;
          align-items: center;
          margin-bottom: 24px;
          gap: 12px;
        }
        .pipeline-title {
          font-size: 24px;
          font-weight: 600;
          color: #1a1a1a;
          margin: 0;
        }
        .config-section {
          background: #f5f5f5;
          padding: 20px;
          border-radius: 8px;
          margin-bottom: 24px;
        }
        .config-row {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 16px;
          margin-bottom: 16px;
        }
        .form-group {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .form-label {
          font-size: 14px;
          font-weight: 500;
          color: #666;
        }
        .form-input, .form-select {
          padding: 10px 12px;
          border: 1px solid #ddd;
          border-radius: 6px;
          font-size: 14px;
          transition: all 0.2s;
        }
        .form-input:focus, .form-select:focus {
          outline: none;
          border-color: #2196f3;
          box-shadow: 0 0 0 3px rgba(33, 150, 243, 0.1);
        }
        .checkbox-group {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .checkbox {
          width: 18px;
          height: 18px;
          cursor: pointer;
        }
        .execute-button {
          background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
          color: white;
          border: none;
          padding: 14px 32px;
          border-radius: 8px;
          font-size: 16px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 8px;
          transition: all 0.3s;
          box-shadow: 0 4px 12px rgba(102, 126, 234, 0.3);
        }
        .execute-button:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 6px 16px rgba(102, 126, 234, 0.4);
        }
        .execute-button:disabled {
          background: #ccc;
          cursor: not-allowed;
          box-shadow: none;
        }
        .pipeline-visualization {
          margin-top: 32px;
          padding: 24px;
          background: linear-gradient(135deg, #667eea15 0%, #764ba215 100%);
          border-radius: 12px;
        }
        .stages-container {
          display: flex;
          justify-content: space-around;
          align-items: center;
          margin-bottom: 24px;
        }
        .stage-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 12px;
          padding: 20px;
          background: white;
          border-radius: 12px;
          min-width: 200px;
          box-shadow: 0 2px 8px rgba(0,0,0,0.08);
          transition: all 0.3s;
        }
        .stage-card:hover {
          transform: translateY(-4px);
          box-shadow: 0 4px 16px rgba(0,0,0,0.12);
        }
        .stage-name {
          font-size: 18px;
          font-weight: 600;
          color: #1a1a1a;
        }
        .stage-status {
          font-size: 13px;
          padding: 4px 12px;
          border-radius: 12px;
          font-weight: 500;
          text-transform: uppercase;
        }
        .stage-duration {
          font-size: 13px;
          color: #666;
        }
        .stage-arrow {
          font-size: 32px;
          color: #ddd;
        }
        .pipeline-info {
          background: white;
          padding: 16px;
          border-radius: 8px;
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 16px;
        }
        .info-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .info-label {
          font-size: 12px;
          color: #666;
          text-transform: uppercase;
        }
        .info-value {
          font-size: 14px;
          font-weight: 600;
          color: #1a1a1a;
        }
        .deployment-url {
          display: flex;
          align-items: center;
          gap: 8px;
          color: #2196f3;
          cursor: pointer;
          text-decoration: none;
        }
        .deployment-url:hover {
          text-decoration: underline;
        }
        @keyframes rotate {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        .rotating {
          animation: rotate 2s linear infinite;
        }
      `}</style>

      {notification && (
        <div style={{
          padding: '12px 16px',
          borderRadius: '8px',
          marginBottom: '16px',
          background: notification.type === 'success' ? '#e8f5e9' : '#ffebee',
          color: notification.type === 'success' ? '#2e7d32' : '#c62828',
          border: `1px solid ${notification.type === 'success' ? '#a5d6a7' : '#ef9a9a'}`,
          display: 'flex',
          alignItems: 'center',
          gap: '8px'
        }}>
          {notification.type === 'success' ? <CheckCircle size={20} /> : <XCircle size={20} />}
          {notification.message}
        </div>
      )}

      <div className="pipeline-header">
        <Rocket size={32} style={{ color: '#667eea' }} />
        <h2 className="pipeline-title">Integrated CI/CD Pipeline</h2>
      </div>

      <div className="config-section">
        <h3 style={{ marginTop: 0, marginBottom: 16, fontSize: 18, color: '#666' }}>
          Pipeline Configuration
        </h3>

        <div className="config-row">
          <div className="form-group">
            <label className="form-label">Project</label>
            <select
              className="form-select"
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
            >
              <option value="">Select a project...</option>
              {projects.map((project) => (
                <option key={project.projectId} value={project.projectId}>
                  {project.owner}/{project.repo}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Service Name</label>
            <input
              type="text"
              className="form-input"
              placeholder="my-service"
              value={serviceName}
              onChange={(e) => setServiceName(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Environment</label>
            <select
              className="form-select"
              value={environment}
              onChange={(e) => setEnvironment(e.target.value as 'development' | 'staging' | 'production')}
            >
              <option value="development">Development</option>
              <option value="staging">Staging</option>
              <option value="production">Production</option>
            </select>
          </div>
        </div>

        <div className="config-row">
          <div className="form-group">
            <label className="checkbox-group">
              <input
                type="checkbox"
                className="checkbox"
                checked={enableTest}
                onChange={(e) => setEnableTest(e.target.checked)}
              />
              <span className="form-label">Enable Testing</span>
            </label>
            {enableTest && (
              <select
                className="form-select"
                value={testType}
                onChange={(e) => setTestType(e.target.value as 'unit' | 'integration' | 'e2e' | 'performance' | 'security')}
              >
                <option value="unit">Unit Tests</option>
                <option value="integration">Integration Tests</option>
                <option value="e2e">E2E Tests</option>
                <option value="performance">Performance Tests</option>
                <option value="security">Security Tests</option>
              </select>
            )}
          </div>

          <div className="form-group">
            <label className="checkbox-group">
              <input
                type="checkbox"
                className="checkbox"
                checked={enableDeploy}
                onChange={(e) => setEnableDeploy(e.target.checked)}
              />
              <span className="form-label">Enable Deployment</span>
            </label>
            {enableDeploy && (
              <select
                className="form-select"
                value={platform}
                onChange={(e) => setPlatform(e.target.value as 'kubernetes' | 'docker' | 'cloud-run')}
              >
                <option value="docker">Docker</option>
                <option value="kubernetes">Kubernetes</option>
                <option value="cloud-run">Cloud Run</option>
              </select>
            )}
          </div>

          {enableDeploy && (
            <>
              <div className="form-group">
                <label className="checkbox-group">
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={ddnsEnabled}
                    onChange={(e) => setDdnsEnabled(e.target.checked)}
                  />
                  <span className="form-label">Enable DuckDNS (Free)</span>
                </label>
                <small className="form-hint">
                  Automatically update your free DuckDNS domain on each deployment
                </small>
              </div>

              {ddnsEnabled && (
                <div className="form-group">
                  <label className="form-label">DuckDNS Subdomain</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g., callisto-poc (becomes callisto-poc.duckdns.org)"
                    value={ddnsSubdomain}
                    onChange={(e) => setDdnsSubdomain(e.target.value)}
                  />
                  <small className="form-hint">
                    Create free at <a href="https://www.duckdns.org" target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">duckdns.org</a>
                  </small>
                </div>
              )}

              <div className="form-group">
                <label className="checkbox-group">
                  <input
                    type="checkbox"
                    className="checkbox"
                    checked={secureMode}
                    onChange={(e) => setSecureMode(e.target.checked)}
                  />
                  <span className="form-label">Secure Mode (Health Only)</span>
                </label>
              </div>
            </>
          )}
        </div>

        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <button
            className="execute-button"
            onClick={executePipeline}
            disabled={isExecuting || !selectedProject || !serviceName}
          >
            <Play size={20} />
            {isExecuting ? 'Pipeline Running...' : 'Execute Pipeline'}
          </button>
          
          <button
            onClick={fetchProjects}
            style={{
              background: '#f5f5f5',
              color: '#666',
              border: '1px solid #ddd',
              padding: '10px 16px',
              borderRadius: '8px',
              fontSize: '14px',
              fontWeight: '500',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              transition: 'all 0.2s',
            }}
            onMouseEnter={(e) => {
              const target = e.currentTarget as HTMLButtonElement;
              target.style.background = '#efefef';
            }}
            onMouseLeave={(e) => {
              const target = e.currentTarget as HTMLButtonElement;
              target.style.background = '#f5f5f5';
            }}
            title="Refresh project list"
          >
            <RefreshCw size={16} />
            Refresh Projects
          </button>
        </div>
      </div>

      {currentPipeline && (
        <div className="pipeline-visualization">
          <h3 style={{ marginTop: 0, marginBottom: 20, fontSize: 18, color: '#666' }}>
            Pipeline Execution: {currentPipeline.pipelineId.substring(0, 8)}
          </h3>

          <div className="stages-container">
            {/* Build Stage */}
            <div className="stage-card" style={{ borderTop: `4px solid ${getStageColor(currentPipeline.stages.build)}` }}>
              <Settings size={32} style={{ color: getStageColor(currentPipeline.stages.build) }} />
              <div className="stage-name">Build</div>
              {getStageIcon(currentPipeline.stages.build)}
              <div
                className="stage-status"
                style={{
                  background: getStageColor(currentPipeline.stages.build) + '20',
                  color: getStageColor(currentPipeline.stages.build),
                }}
              >
                {currentPipeline.stages.build.status}
              </div>
              <div className="stage-duration">
                {getDuration(currentPipeline.stages.build.startTime, currentPipeline.stages.build.endTime)}
              </div>
            </div>

            <div className="stage-arrow">→</div>

            {/* Test Stage */}
            <div className="stage-card" style={{ borderTop: `4px solid ${getStageColor(currentPipeline.stages.test)}` }}>
              <TestTube2 size={32} style={{ color: getStageColor(currentPipeline.stages.test) }} />
              <div className="stage-name">Test</div>
              {getStageIcon(currentPipeline.stages.test)}
              <div
                className="stage-status"
                style={{
                  background: getStageColor(currentPipeline.stages.test) + '20',
                  color: getStageColor(currentPipeline.stages.test),
                }}
              >
                {currentPipeline.stages.test.status}
              </div>
              <div className="stage-duration">
                {getDuration(currentPipeline.stages.test.startTime, currentPipeline.stages.test.endTime)}
              </div>
            </div>

            <div className="stage-arrow">→</div>

            {/* Deploy Stage */}
            <div className="stage-card" style={{ borderTop: `4px solid ${getStageColor(currentPipeline.stages.deploy)}` }}>
              <Rocket size={32} style={{ color: getStageColor(currentPipeline.stages.deploy) }} />
              <div className="stage-name">Deploy</div>
              {getStageIcon(currentPipeline.stages.deploy)}
              <div
                className="stage-status"
                style={{
                  background: getStageColor(currentPipeline.stages.deploy) + '20',
                  color: getStageColor(currentPipeline.stages.deploy),
                }}
              >
                {currentPipeline.stages.deploy.status}
              </div>
              <div className="stage-duration">
                {getDuration(currentPipeline.stages.deploy.startTime, currentPipeline.stages.deploy.endTime)}
              </div>
            </div>
          </div>

          <div className="pipeline-info">
            <div className="info-item">
              <div className="info-label">Status</div>
              <div className="info-value" style={{
                color: currentPipeline.status === 'completed' ? '#4caf50' :
                       currentPipeline.status === 'failed' ? '#f44336' : '#2196f3'
              }}>
                {currentPipeline.status.toUpperCase()}
              </div>
            </div>

            <div className="info-item">
              <div className="info-label">Project</div>
              <div className="info-value">{currentPipeline.projectId}</div>
            </div>

            {currentPipeline.metadata.deploymentUrl && (
              <div className="info-item">
                <div className="info-label">Deployment URL</div>
                <a
                  href={currentPipeline.metadata.deploymentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="deployment-url info-value"
                >
                  {currentPipeline.metadata.deploymentUrl}
                  <ExternalLink size={16} />
                </a>
              </div>
            )}

            <div className="info-item">
              <div className="info-label">Created</div>
              <div className="info-value">
                {new Date(currentPipeline.createdAt).toLocaleTimeString()}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default IntegratedPipeline;
