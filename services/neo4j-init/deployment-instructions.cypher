// ============================================================
// CallistoAI - Deployment Instructions for Knowledge Graph
// ============================================================
// This Cypher script creates the deployment knowledge base
// including cloud providers, deployment patterns, and instructions

// ============================================================
// Part 1: Cloud Provider Nodes
// ============================================================

// Create GCP Provider Node
CREATE (gcp:CloudProvider {
  id: 'gcp',
  name: 'Google Cloud Platform',
  shortName: 'GCP',
  description: 'Google Cloud Platform provides a suite of cloud computing services',
  website: 'https://cloud.google.com',
  documentation: 'https://cloud.google.com/docs',
  services: ['Cloud Run', 'GKE', 'App Engine', 'Compute Engine', 'Cloud Build', 'Artifact Registry'],
  regions: ['us-central1', 'us-east1', 'us-west1', 'europe-west1', 'asia-east1'],
  credentialType: 'gcp',
  credentialFields: ['projectId', 'serviceAccountKey'],
  createdAt: datetime()
});

// Create AWS Provider Node (for future expansion)
CREATE (aws:CloudProvider {
  id: 'aws',
  name: 'Amazon Web Services',
  shortName: 'AWS',
  description: 'Amazon Web Services provides on-demand cloud computing platforms',
  website: 'https://aws.amazon.com',
  documentation: 'https://docs.aws.amazon.com',
  services: ['ECS', 'EKS', 'Lambda', 'EC2', 'Fargate', 'ECR'],
  regions: ['us-east-1', 'us-west-2', 'eu-west-1', 'ap-northeast-1'],
  credentialType: 'aws',
  credentialFields: ['accessKeyId', 'secretAccessKey', 'region'],
  createdAt: datetime()
});

// Create Azure Provider Node (for future expansion)
CREATE (azure:CloudProvider {
  id: 'azure',
  name: 'Microsoft Azure',
  shortName: 'Azure',
  description: 'Microsoft Azure is a cloud computing platform',
  website: 'https://azure.microsoft.com',
  documentation: 'https://docs.microsoft.com/en-us/azure',
  services: ['AKS', 'Container Instances', 'App Service', 'Functions', 'Container Registry'],
  regions: ['eastus', 'westus', 'westeurope', 'northeurope'],
  credentialType: 'azure',
  credentialFields: ['subscriptionId', 'tenantId', 'clientId', 'clientSecret'],
  createdAt: datetime()
});

// ============================================================
// Part 2: Deployment Platform Nodes
// ============================================================

// Cloud Run Platform
CREATE (cloudrun:DeploymentPlatform {
  id: 'cloudrun',
  name: 'Google Cloud Run',
  provider: 'gcp',
  type: 'serverless',
  description: 'Fully managed serverless platform for containerized applications',
  features: ['Auto-scaling', 'Pay-per-use', 'HTTPS endpoints', 'Custom domains', 'Concurrency control'],
  bestFor: ['Stateless HTTP services', 'APIs', 'Microservices', 'Event-driven apps'],
  limitations: ['Request timeout max 60 min', 'Memory max 32 GiB', 'No persistent storage'],
  pricing: 'Per request + compute time',
  minInstances: 0,
  maxInstances: 1000,
  defaultPort: 8080,
  documentation: 'https://cloud.google.com/run/docs',
  createdAt: datetime()
});

// GKE Platform
CREATE (gke:DeploymentPlatform {
  id: 'gke',
  name: 'Google Kubernetes Engine',
  provider: 'gcp',
  type: 'kubernetes',
  description: 'Managed Kubernetes service for containerized applications',
  features: ['Full Kubernetes API', 'Node auto-provisioning', 'Autopilot mode', 'Multi-cluster', 'GPU support'],
  bestFor: ['Complex microservices', 'Stateful applications', 'Long-running processes', 'Custom networking'],
  limitations: ['Cluster management overhead', 'Minimum cluster cost', 'Learning curve'],
  pricing: 'Per node + management fee',
  nodeTypes: ['e2-micro', 'e2-small', 'e2-medium', 'e2-standard-2', 'e2-standard-4'],
  documentation: 'https://cloud.google.com/kubernetes-engine/docs',
  createdAt: datetime()
});

// App Engine Platform
CREATE (appengine:DeploymentPlatform {
  id: 'appengine',
  name: 'Google App Engine',
  provider: 'gcp',
  type: 'paas',
  description: 'Platform as a Service for web applications',
  features: ['Automatic scaling', 'Version management', 'Traffic splitting', 'Built-in services'],
  bestFor: ['Web applications', 'Simple APIs', 'Quick deployments'],
  limitations: ['Less control than GKE', 'Vendor lock-in', 'Fixed runtimes'],
  pricing: 'Per instance hour',
  runtimes: ['nodejs', 'python', 'java', 'go', 'php', 'ruby'],
  documentation: 'https://cloud.google.com/appengine/docs',
  createdAt: datetime()
});

// ============================================================
// Part 3: Deployment Strategy Templates
// ============================================================

// Monolith Strategy
CREATE (monolith:DeploymentStrategy {
  id: 'monolith',
  name: 'Monolith Deployment',
  description: 'Deploy application as a single unit',
  advantages: ['Simpler architecture', 'Easier debugging', 'Single deployment', 'Lower latency'],
  disadvantages: ['Scaling limitations', 'Larger deployments', 'Technology lock-in', 'Team bottlenecks'],
  bestFor: ['Small teams', 'Simple applications', 'MVPs', 'Startups'],
  recommendedPlatforms: ['cloudrun', 'appengine', 'compute'],
  scalingType: 'vertical_and_horizontal',
  createdAt: datetime()
});

// Microservices Strategy
CREATE (microservices:DeploymentStrategy {
  id: 'microservices',
  name: 'Microservices Deployment',
  description: 'Deploy application as independent, loosely coupled services',
  advantages: ['Independent scaling', 'Technology flexibility', 'Team autonomy', 'Fault isolation'],
  disadvantages: ['Distributed complexity', 'Network overhead', 'Data consistency', 'Operational overhead'],
  bestFor: ['Large teams', 'Complex applications', 'High-scale systems', 'Diverse technology needs'],
  recommendedPlatforms: ['gke', 'cloudrun'],
  scalingType: 'horizontal',
  requiresServiceMesh: false,
  recommendedPatterns: ['API Gateway', 'Service Discovery', 'Circuit Breaker', 'Event-Driven'],
  createdAt: datetime()
});

// ============================================================
// Part 4: Deployment Instructions
// ============================================================

// Cloud Run Monolith Deployment Instruction
CREATE (cr_mono_instruction:DeploymentInstruction {
  id: 'cloudrun_monolith_deploy',
  name: 'Deploy Monolith to Cloud Run',
  platform: 'cloudrun',
  strategy: 'monolith',
  description: 'Step-by-step guide to deploy a monolith application to Cloud Run',
  prerequisites: [
    'GCP Project with billing enabled',
    'gcloud CLI installed and authenticated',
    'Docker installed locally',
    'Dockerfile in project root'
  ],
  steps: [
    'Step 1: Configure GCP project - gcloud config set project YOUR_PROJECT_ID',
    'Step 2: Enable Cloud Run API - gcloud services enable run.googleapis.com',
    'Step 3: Enable Artifact Registry - gcloud services enable artifactregistry.googleapis.com',
    'Step 4: Build Docker image - gcloud builds submit --tag gcr.io/PROJECT_ID/SERVICE_NAME',
    'Step 5: Deploy to Cloud Run - gcloud run deploy SERVICE_NAME --image gcr.io/PROJECT_ID/SERVICE_NAME --platform managed --region REGION --allow-unauthenticated',
    'Step 6: Verify deployment - gcloud run services describe SERVICE_NAME --region REGION'
  ],
  templateVariables: ['PROJECT_ID', 'SERVICE_NAME', 'REGION'],
  estimatedDuration: 300000,
  rollbackCommand: 'gcloud run services update-traffic SERVICE_NAME --to-revisions=PREVIOUS_REVISION=100 --region REGION',
  createdAt: datetime()
});

// GKE Microservices Deployment Instruction
CREATE (gke_micro_instruction:DeploymentInstruction {
  id: 'gke_microservices_deploy',
  name: 'Deploy Microservices to GKE',
  platform: 'gke',
  strategy: 'microservices',
  description: 'Step-by-step guide to deploy microservices to Google Kubernetes Engine',
  prerequisites: [
    'GCP Project with billing enabled',
    'gcloud CLI installed and authenticated',
    'kubectl installed',
    'Kubernetes manifests prepared',
    'Container images pushed to registry'
  ],
  steps: [
    'Step 1: Create GKE cluster - gcloud container clusters create CLUSTER_NAME --zone ZONE --num-nodes 3',
    'Step 2: Get cluster credentials - gcloud container clusters get-credentials CLUSTER_NAME --zone ZONE',
    'Step 3: Create namespace - kubectl create namespace NAMESPACE',
    'Step 4: Apply ConfigMaps and Secrets - kubectl apply -f configmaps/ -n NAMESPACE',
    'Step 5: Apply Deployments - kubectl apply -f deployments/ -n NAMESPACE',
    'Step 6: Apply Services - kubectl apply -f services/ -n NAMESPACE',
    'Step 7: Apply Ingress - kubectl apply -f ingress.yaml -n NAMESPACE',
    'Step 8: Verify deployments - kubectl get pods -n NAMESPACE',
    'Step 9: Get external IP - kubectl get ingress -n NAMESPACE'
  ],
  templateVariables: ['CLUSTER_NAME', 'ZONE', 'NAMESPACE', 'PROJECT_ID'],
  estimatedDuration: 600000,
  rollbackCommand: 'kubectl rollout undo deployment/DEPLOYMENT_NAME -n NAMESPACE',
  createdAt: datetime()
});

// Docker Build Instruction
CREATE (docker_build_instruction:DeploymentInstruction {
  id: 'docker_build',
  name: 'Build Docker Image',
  platform: 'all',
  strategy: 'all',
  description: 'Instructions for building Docker images for deployment',
  prerequisites: [
    'Docker installed',
    'Dockerfile in project root',
    'Application code ready'
  ],
  steps: [
    'Step 1: Verify Dockerfile exists and is valid',
    'Step 2: Build image locally - docker build -t IMAGE_NAME:TAG .',
    'Step 3: Test image locally - docker run -p 8080:8080 IMAGE_NAME:TAG',
    'Step 4: Tag for registry - docker tag IMAGE_NAME:TAG REGISTRY/IMAGE_NAME:TAG',
    'Step 5: Push to registry - docker push REGISTRY/IMAGE_NAME:TAG'
  ],
  templateVariables: ['IMAGE_NAME', 'TAG', 'REGISTRY'],
  estimatedDuration: 120000,
  createdAt: datetime()
});

// ============================================================
// Part 5: Kubernetes Resource Templates
// ============================================================

// Deployment Template
CREATE (k8s_deployment:KubernetesTemplate {
  id: 'k8s_deployment',
  kind: 'Deployment',
  apiVersion: 'apps/v1',
  description: 'Kubernetes Deployment template for running containerized applications',
  requiredFields: ['name', 'image', 'port', 'replicas'],
  optionalFields: ['resources', 'healthCheck', 'envVars', 'volumes'],
  template: '
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{name}}
  namespace: {{namespace}}
  labels:
    app: {{name}}
spec:
  replicas: {{replicas}}
  selector:
    matchLabels:
      app: {{name}}
  template:
    metadata:
      labels:
        app: {{name}}
    spec:
      containers:
      - name: {{name}}
        image: {{image}}
        ports:
        - containerPort: {{port}}
        resources:
          requests:
            memory: "{{memory}}"
            cpu: "{{cpu}}"
          limits:
            memory: "{{memoryLimit}}"
            cpu: "{{cpuLimit}}"
        livenessProbe:
          httpGet:
            path: {{healthPath}}
            port: {{port}}
          initialDelaySeconds: 10
          periodSeconds: 10
        readinessProbe:
          httpGet:
            path: {{healthPath}}
            port: {{port}}
          initialDelaySeconds: 5
          periodSeconds: 5
',
  createdAt: datetime()
});

// Service Template
CREATE (k8s_service:KubernetesTemplate {
  id: 'k8s_service',
  kind: 'Service',
  apiVersion: 'v1',
  description: 'Kubernetes Service template for exposing applications',
  requiredFields: ['name', 'port', 'targetPort'],
  optionalFields: ['type', 'nodePort'],
  template: '
apiVersion: v1
kind: Service
metadata:
  name: {{name}}
  namespace: {{namespace}}
spec:
  selector:
    app: {{name}}
  ports:
  - port: {{port}}
    targetPort: {{targetPort}}
  type: {{type}}
',
  createdAt: datetime()
});

// HPA Template
CREATE (k8s_hpa:KubernetesTemplate {
  id: 'k8s_hpa',
  kind: 'HorizontalPodAutoscaler',
  apiVersion: 'autoscaling/v2',
  description: 'Kubernetes HPA template for auto-scaling',
  requiredFields: ['name', 'minReplicas', 'maxReplicas', 'targetCPU'],
  template: '
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: {{name}}-hpa
  namespace: {{namespace}}
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: {{name}}
  minReplicas: {{minReplicas}}
  maxReplicas: {{maxReplicas}}
  metrics:
  - type: Resource
    resource:
      name: cpu
      target:
        type: Utilization
        averageUtilization: {{targetCPU}}
',
  createdAt: datetime()
});

// ============================================================
// Part 6: Create Relationships
// ============================================================

// Connect platforms to providers
MATCH (cloudrun:DeploymentPlatform {id: 'cloudrun'}), (gcp:CloudProvider {id: 'gcp'})
CREATE (cloudrun)-[:PROVIDED_BY]->(gcp);

MATCH (gke:DeploymentPlatform {id: 'gke'}), (gcp:CloudProvider {id: 'gcp'})
CREATE (gke)-[:PROVIDED_BY]->(gcp);

MATCH (appengine:DeploymentPlatform {id: 'appengine'}), (gcp:CloudProvider {id: 'gcp'})
CREATE (appengine)-[:PROVIDED_BY]->(gcp);

// Connect strategies to platforms
MATCH (monolith:DeploymentStrategy {id: 'monolith'}), (cloudrun:DeploymentPlatform {id: 'cloudrun'})
CREATE (monolith)-[:RECOMMENDED_FOR {priority: 1, reason: 'Simple deployment, auto-scaling'}]->(cloudrun);

MATCH (monolith:DeploymentStrategy {id: 'monolith'}), (appengine:DeploymentPlatform {id: 'appengine'})
CREATE (monolith)-[:RECOMMENDED_FOR {priority: 2, reason: 'PaaS simplicity'}]->(appengine);

MATCH (microservices:DeploymentStrategy {id: 'microservices'}), (gke:DeploymentPlatform {id: 'gke'})
CREATE (microservices)-[:RECOMMENDED_FOR {priority: 1, reason: 'Full Kubernetes features'}]->(gke);

MATCH (microservices:DeploymentStrategy {id: 'microservices'}), (cloudrun:DeploymentPlatform {id: 'cloudrun'})
CREATE (microservices)-[:RECOMMENDED_FOR {priority: 2, reason: 'Serverless microservices'}]->(cloudrun);

// Connect instructions to platforms and strategies
MATCH (instruction:DeploymentInstruction {id: 'cloudrun_monolith_deploy'}), (cloudrun:DeploymentPlatform {id: 'cloudrun'})
CREATE (instruction)-[:APPLIES_TO]->(cloudrun);

MATCH (instruction:DeploymentInstruction {id: 'cloudrun_monolith_deploy'}), (monolith:DeploymentStrategy {id: 'monolith'})
CREATE (instruction)-[:USES_STRATEGY]->(monolith);

MATCH (instruction:DeploymentInstruction {id: 'gke_microservices_deploy'}), (gke:DeploymentPlatform {id: 'gke'})
CREATE (instruction)-[:APPLIES_TO]->(gke);

MATCH (instruction:DeploymentInstruction {id: 'gke_microservices_deploy'}), (microservices:DeploymentStrategy {id: 'microservices'})
CREATE (instruction)-[:USES_STRATEGY]->(microservices);

// Connect templates to instructions
MATCH (template:KubernetesTemplate {id: 'k8s_deployment'}), (instruction:DeploymentInstruction {id: 'gke_microservices_deploy'})
CREATE (instruction)-[:USES_TEMPLATE]->(template);

MATCH (template:KubernetesTemplate {id: 'k8s_service'}), (instruction:DeploymentInstruction {id: 'gke_microservices_deploy'})
CREATE (instruction)-[:USES_TEMPLATE]->(template);

// ============================================================
// Part 7: Common Deployment Issues and Resolutions
// ============================================================

CREATE (issue1:DeploymentIssue {
  id: 'container_crash_loop',
  name: 'Container CrashLoopBackOff',
  category: 'runtime',
  symptoms: ['Pod status CrashLoopBackOff', 'Container restarts frequently', 'Exit code 1 or 137'],
  commonCauses: [
    'Application crash on startup',
    'Missing environment variables',
    'OOMKilled (out of memory)',
    'Failed health checks',
    'Missing dependencies'
  ],
  diagnosticSteps: [
    'kubectl describe pod POD_NAME -n NAMESPACE',
    'kubectl logs POD_NAME -n NAMESPACE --previous',
    'kubectl get events -n NAMESPACE'
  ],
  resolutions: [
    {name: 'Check logs', command: 'kubectl logs POD_NAME -n NAMESPACE', description: 'View container logs for error messages'},
    {name: 'Increase memory', command: 'Update resources.limits.memory in deployment', description: 'Container may be OOMKilled'},
    {name: 'Fix health check', command: 'Verify livenessProbe path exists and returns 200', description: 'Health check may be failing'},
    {name: 'Check env vars', command: 'kubectl describe pod POD_NAME | grep -A 10 Environment', description: 'Missing required env vars'}
  ],
  createdAt: datetime()
});

CREATE (issue2:DeploymentIssue {
  id: 'image_pull_error',
  name: 'Image Pull Error',
  category: 'deployment',
  symptoms: ['ImagePullBackOff', 'ErrImagePull', 'Failed to pull image'],
  commonCauses: [
    'Image not found in registry',
    'Authentication failure',
    'Wrong image tag',
    'Registry quota exceeded'
  ],
  diagnosticSteps: [
    'kubectl describe pod POD_NAME -n NAMESPACE',
    'Verify image exists in registry',
    'Check imagePullSecrets'
  ],
  resolutions: [
    {name: 'Verify image', command: 'docker pull IMAGE:TAG', description: 'Ensure image exists and is accessible'},
    {name: 'Create pull secret', command: 'kubectl create secret docker-registry regcred --docker-server=gcr.io --docker-username=_json_key --docker-password="$(cat key.json)"', description: 'Create registry credentials'},
    {name: 'Add imagePullSecrets', command: 'Add imagePullSecrets to pod spec', description: 'Reference the registry credentials'}
  ],
  createdAt: datetime()
});

CREATE (issue3:DeploymentIssue {
  id: 'service_unavailable',
  name: 'Service Unavailable',
  category: 'networking',
  symptoms: ['503 Service Unavailable', 'Connection refused', 'No endpoints available'],
  commonCauses: [
    'No healthy pods',
    'Service selector mismatch',
    'Port mismatch',
    'Network policy blocking'
  ],
  diagnosticSteps: [
    'kubectl get endpoints SERVICE_NAME -n NAMESPACE',
    'kubectl describe service SERVICE_NAME -n NAMESPACE',
    'kubectl get pods -l app=APP_NAME -n NAMESPACE'
  ],
  resolutions: [
    {name: 'Check endpoints', command: 'kubectl get endpoints SERVICE_NAME', description: 'Verify service has endpoints'},
    {name: 'Match selectors', command: 'Ensure service selector matches pod labels', description: 'Service-pod label mismatch'},
    {name: 'Check ports', command: 'Verify targetPort matches container port', description: 'Port configuration error'}
  ],
  createdAt: datetime()
});

// ============================================================
// Part 8: Deployment Metrics and SLOs
// ============================================================

CREATE (slo1:DeploymentSLO {
  id: 'deployment_success_rate',
  name: 'Deployment Success Rate',
  description: 'Percentage of deployments that succeed without rollback',
  target: 0.95,
  warningThreshold: 0.90,
  criticalThreshold: 0.80,
  measurement: 'successful_deployments / total_deployments',
  window: '7d',
  createdAt: datetime()
});

CREATE (slo2:DeploymentSLO {
  id: 'deployment_duration',
  name: 'Deployment Duration',
  description: 'Time from deployment start to healthy service',
  target: 300000,
  warningThreshold: 600000,
  criticalThreshold: 900000,
  measurement: 'deployment_complete_time - deployment_start_time',
  window: 'per_deployment',
  createdAt: datetime()
});

CREATE (slo3:DeploymentSLO {
  id: 'rollback_rate',
  name: 'Rollback Rate',
  description: 'Percentage of deployments that require rollback',
  target: 0.05,
  warningThreshold: 0.10,
  criticalThreshold: 0.20,
  measurement: 'rollback_count / total_deployments',
  window: '30d',
  createdAt: datetime()
});

// ============================================================
// End of Deployment Instructions Script
// ============================================================
