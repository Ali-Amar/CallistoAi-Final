/**
 * Infrastructure as Code (IaC) Generator Component
 * Generates Terraform, Pulumi, and CloudFormation templates from cloud documentation
 */

import React, { useState } from 'react';
import {
  Cloud,
  Code,
  Download,
  Copy,
  Check,
  Loader2,
  FileCode,
  Settings,
  Play,
  RefreshCw,
} from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { toast } from 'sonner';
import { useIaCGenerator } from '@/hooks/use-integrations';

// Cloud providers supported
const CLOUD_PROVIDERS = [
  { id: 'gcp', name: 'Google Cloud Platform', icon: '☁️' },
  { id: 'aws', name: 'Amazon Web Services', icon: '🌩️' },
  { id: 'azure', name: 'Microsoft Azure', icon: '⚡' },
] as const;

// IaC formats supported
const IAC_FORMATS = [
  { id: 'terraform', name: 'Terraform', extension: '.tf', language: 'hcl' },
  { id: 'pulumi', name: 'Pulumi', extension: '.ts', language: 'typescript' },
  { id: 'cloudformation', name: 'CloudFormation', extension: '.yaml', language: 'yaml' },
] as const;

// Resource types
const RESOURCE_TYPES = [
  { id: 'cloud_run', name: 'Cloud Run / Container Service', providers: ['gcp', 'aws', 'azure'] },
  { id: 'cloud_function', name: 'Cloud Function / Lambda', providers: ['gcp', 'aws', 'azure'] },
  { id: 'compute_instance', name: 'Compute Instance / VM', providers: ['gcp', 'aws', 'azure'] },
  { id: 'kubernetes', name: 'Kubernetes Cluster', providers: ['gcp', 'aws', 'azure'] },
  { id: 'database', name: 'Database (SQL/NoSQL)', providers: ['gcp', 'aws', 'azure'] },
  { id: 'storage', name: 'Object Storage', providers: ['gcp', 'aws', 'azure'] },
  { id: 'networking', name: 'VPC / Networking', providers: ['gcp', 'aws', 'azure'] },
] as const;

export interface IaCGeneratorProps {
  /** Initial documentation URL to extract from */
  initialDocUrl?: string;
  /** Initial cloud provider */
  initialProvider?: string;
  /** Callback when template is generated */
  onTemplateGenerated?: (template: GeneratedTemplate) => void;
  /** Whether to show the full UI or compact mode */
  compact?: boolean;
}

export interface GeneratedTemplate {
  format: string;
  content: string;
  filename: string;
  resourceType: string;
  provider: string;
}

export const IaCGenerator: React.FC<IaCGeneratorProps> = ({
  initialDocUrl = '',
  initialProvider = 'gcp',
  onTemplateGenerated,
  compact = false,
}) => {
  const [docUrl, setDocUrl] = useState(initialDocUrl);
  const [provider, setProvider] = useState(initialProvider);
  const [resourceType, setResourceType] = useState('cloud_run');
  const [format, setFormat] = useState('terraform');
  const [customConfig, setCustomConfig] = useState('');
  const [generatedTemplates, setGeneratedTemplates] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState<string | null>(null);

  const { mutate: generateIaC, isPending: isGenerating } = useIaCGenerator();

  const handleGenerate = () => {
    if (!docUrl.trim()) {
      toast.error('Please provide a documentation URL');
      return;
    }

    generateIaC(
      {
        sourceDocUrl: docUrl,
        provider,
        targetFormat: format,
        options: customConfig ? JSON.parse(customConfig) : undefined,
      },
      {
        onSuccess: (data) => {
          const templates: Record<string, string> = {};
          
          // Generate templates for all formats
          if (data.templates) {
            data.templates.forEach((t: { format: string; content: string }) => {
              templates[t.format] = t.content;
            });
          } else {
            // Fallback templates if API doesn't return full data
            templates.terraform = generateTerraformTemplate(provider, resourceType);
            templates.pulumi = generatePulumiTemplate(provider, resourceType);
            templates.cloudformation = generateCloudFormationTemplate(provider, resourceType);
          }

          setGeneratedTemplates(templates);
          
          if (onTemplateGenerated) {
            const formatInfo = IAC_FORMATS.find((f) => f.id === format);
            onTemplateGenerated({
              format,
              content: templates[format] || '',
              filename: `${resourceType}${formatInfo?.extension || '.tf'}`,
              resourceType,
              provider,
            });
          }

          toast.success('Templates generated successfully');
        },
        onError: (error) => {
          // Generate fallback templates on error
          const templates: Record<string, string> = {
            terraform: generateTerraformTemplate(provider, resourceType),
            pulumi: generatePulumiTemplate(provider, resourceType),
            cloudformation: generateCloudFormationTemplate(provider, resourceType),
          };
          setGeneratedTemplates(templates);
          toast.info('Generated default templates (API unavailable)');
        },
      }
    );
  };

  const handleCopy = async (formatId: string) => {
    const content = generatedTemplates[formatId];
    if (content) {
      await navigator.clipboard.writeText(content);
      setCopied(formatId);
      setTimeout(() => setCopied(null), 2000);
      toast.success('Copied to clipboard');
    }
  };

  const handleDownload = (formatId: string) => {
    const content = generatedTemplates[formatId];
    const formatInfo = IAC_FORMATS.find((f) => f.id === formatId);
    
    if (content && formatInfo) {
      const blob = new Blob([content], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${resourceType}${formatInfo.extension}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Downloaded file');
    }
  };

  if (compact) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Code className="w-5 h-5" />
            IaC Generator
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            placeholder="Documentation URL"
            value={docUrl}
            onChange={(e) => setDocUrl(e.target.value)}
          />
          <div className="flex gap-2">
            <Select value={provider} onValueChange={setProvider}>
              <SelectTrigger className="flex-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CLOUD_PROVIDERS.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.icon} {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button onClick={handleGenerate} disabled={isGenerating}>
              {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <FileCode className="w-6 h-6" />
          Infrastructure as Code Generator
        </CardTitle>
        <CardDescription>
          Generate Terraform, Pulumi, or CloudFormation templates from cloud documentation
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Configuration Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="docUrl">Documentation URL</Label>
            <Input
              id="docUrl"
              placeholder="https://cloud.google.com/run/docs/..."
              value={docUrl}
              onChange={(e) => setDocUrl(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Enter the URL of the cloud documentation to extract configuration from
            </p>
          </div>

          <div className="space-y-2">
            <Label>Cloud Provider</Label>
            <Select value={provider} onValueChange={setProvider}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CLOUD_PROVIDERS.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    <span className="flex items-center gap-2">
                      <span>{p.icon}</span>
                      <span>{p.name}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Resource Type</Label>
            <Select value={resourceType} onValueChange={setResourceType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {RESOURCE_TYPES.filter((r) => r.providers.includes(provider as any)).map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Output Format</Label>
            <Select value={format} onValueChange={setFormat}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {IAC_FORMATS.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    <span className="flex items-center gap-2">
                      <Badge variant="outline" className="text-xs">
                        {f.extension}
                      </Badge>
                      <span>{f.name}</span>
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Advanced Configuration */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4" />
            <Label>Custom Configuration (JSON, optional)</Label>
          </div>
          <Textarea
            placeholder='{"region": "us-central1", "memory": "512Mi", "cpu": "1"}'
            value={customConfig}
            onChange={(e) => setCustomConfig(e.target.value)}
            className="font-mono text-sm"
            rows={3}
          />
        </div>

        {/* Generate Button */}
        <Button onClick={handleGenerate} disabled={isGenerating} className="w-full">
          {isGenerating ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Generating Templates...
            </>
          ) : (
            <>
              <Cloud className="w-4 h-4 mr-2" />
              Generate Infrastructure Templates
            </>
          )}
        </Button>

        {/* Generated Templates */}
        {Object.keys(generatedTemplates).length > 0 && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Generated Templates</h3>
              <Button variant="ghost" size="sm" onClick={handleGenerate}>
                <RefreshCw className="w-4 h-4 mr-1" />
                Regenerate
              </Button>
            </div>

            <Tabs defaultValue={format} className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                {IAC_FORMATS.map((f) => (
                  <TabsTrigger key={f.id} value={f.id} disabled={!generatedTemplates[f.id]}>
                    {f.name}
                  </TabsTrigger>
                ))}
              </TabsList>

              {IAC_FORMATS.map((f) => (
                <TabsContent key={f.id} value={f.id} className="mt-4">
                  {generatedTemplates[f.id] ? (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <Badge variant="secondary">
                          {resourceType}
                          {f.extension}
                        </Badge>
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleCopy(f.id)}
                          >
                            {copied === f.id ? (
                              <Check className="w-4 h-4" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDownload(f.id)}
                          >
                            <Download className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                      <ScrollArea className="h-[400px] rounded-md border">
                        <pre className="p-4 text-sm font-mono whitespace-pre-wrap">
                          {generatedTemplates[f.id]}
                        </pre>
                      </ScrollArea>
                    </div>
                  ) : (
                    <div className="text-center py-8 text-muted-foreground">
                      Template not available
                    </div>
                  )}
                </TabsContent>
              ))}
            </Tabs>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

// Helper functions to generate fallback templates

function generateTerraformTemplate(provider: string, resourceType: string): string {
  const providerConfig: Record<string, string> = {
    gcp: `terraform {
  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

variable "project_id" {
  description = "GCP Project ID"
  type        = string
}

variable "region" {
  description = "GCP Region"
  type        = string
  default     = "us-central1"
}`,
    aws: `terraform {
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.region
}

variable "region" {
  description = "AWS Region"
  type        = string
  default     = "us-east-1"
}`,
    azure: `terraform {
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 3.0"
    }
  }
}

provider "azurerm" {
  features {}
}

variable "resource_group_name" {
  description = "Azure Resource Group Name"
  type        = string
}

variable "location" {
  description = "Azure Region"
  type        = string
  default     = "eastus"
}`,
  };

  const resourceConfig: Record<string, Record<string, string>> = {
    cloud_run: {
      gcp: `
resource "google_cloud_run_v2_service" "service" {
  name     = var.service_name
  location = var.region

  template {
    containers {
      image = var.container_image
      
      resources {
        limits = {
          cpu    = var.cpu
          memory = var.memory
        }
      }

      env {
        name  = "ENVIRONMENT"
        value = var.environment
      }
    }

    scaling {
      min_instance_count = var.min_instances
      max_instance_count = var.max_instances
    }
  }

  traffic {
    percent = 100
    type    = "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST"
  }
}

variable "service_name" {
  description = "Name of the Cloud Run service"
  type        = string
}

variable "container_image" {
  description = "Container image to deploy"
  type        = string
}

variable "cpu" {
  description = "CPU limit"
  type        = string
  default     = "1"
}

variable "memory" {
  description = "Memory limit"
  type        = string
  default     = "512Mi"
}

variable "min_instances" {
  description = "Minimum number of instances"
  type        = number
  default     = 0
}

variable "max_instances" {
  description = "Maximum number of instances"
  type        = number
  default     = 100
}

variable "environment" {
  description = "Environment name"
  type        = string
  default     = "production"
}

output "service_url" {
  value = google_cloud_run_v2_service.service.uri
}`,
      aws: `
resource "aws_ecs_cluster" "cluster" {
  name = var.cluster_name
}

resource "aws_ecs_task_definition" "task" {
  family                   = var.service_name
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = var.cpu
  memory                   = var.memory
  execution_role_arn       = aws_iam_role.execution_role.arn

  container_definitions = jsonencode([
    {
      name  = var.service_name
      image = var.container_image
      portMappings = [
        {
          containerPort = 8080
          hostPort      = 8080
        }
      ]
      environment = [
        {
          name  = "ENVIRONMENT"
          value = var.environment
        }
      ]
    }
  ])
}

resource "aws_ecs_service" "service" {
  name            = var.service_name
  cluster         = aws_ecs_cluster.cluster.id
  task_definition = aws_ecs_task_definition.task.arn
  desired_count   = var.desired_count
  launch_type     = "FARGATE"

  network_configuration {
    subnets          = var.subnet_ids
    security_groups  = var.security_group_ids
    assign_public_ip = true
  }
}

variable "cluster_name" {
  description = "ECS Cluster name"
  type        = string
}

variable "service_name" {
  description = "Service name"
  type        = string
}

variable "container_image" {
  description = "Container image"
  type        = string
}

variable "cpu" {
  description = "CPU units"
  type        = string
  default     = "256"
}

variable "memory" {
  description = "Memory in MB"
  type        = string
  default     = "512"
}

variable "desired_count" {
  description = "Desired task count"
  type        = number
  default     = 1
}

variable "subnet_ids" {
  description = "Subnet IDs"
  type        = list(string)
}

variable "security_group_ids" {
  description = "Security Group IDs"
  type        = list(string)
}

variable "environment" {
  description = "Environment"
  type        = string
  default     = "production"
}`,
      azure: `
resource "azurerm_container_app_environment" "env" {
  name                = var.environment_name
  location            = var.location
  resource_group_name = var.resource_group_name
}

resource "azurerm_container_app" "app" {
  name                         = var.app_name
  container_app_environment_id = azurerm_container_app_environment.env.id
  resource_group_name          = var.resource_group_name
  revision_mode                = "Single"

  template {
    container {
      name   = var.app_name
      image  = var.container_image
      cpu    = var.cpu
      memory = var.memory

      env {
        name  = "ENVIRONMENT"
        value = var.environment
      }
    }

    min_replicas = var.min_replicas
    max_replicas = var.max_replicas
  }

  ingress {
    external_enabled = true
    target_port      = 8080
    traffic_weight {
      percentage      = 100
      latest_revision = true
    }
  }
}

variable "environment_name" {
  description = "Container App Environment name"
  type        = string
}

variable "app_name" {
  description = "Container App name"
  type        = string
}

variable "container_image" {
  description = "Container image"
  type        = string
}

variable "cpu" {
  description = "CPU cores"
  type        = number
  default     = 0.5
}

variable "memory" {
  description = "Memory in Gi"
  type        = string
  default     = "1Gi"
}

variable "min_replicas" {
  description = "Minimum replicas"
  type        = number
  default     = 0
}

variable "max_replicas" {
  description = "Maximum replicas"
  type        = number
  default     = 10
}

variable "environment" {
  description = "Environment"
  type        = string
  default     = "production"
}

output "app_url" {
  value = azurerm_container_app.app.latest_revision_fqdn
}`,
    },
  };

  const base = providerConfig[provider] || providerConfig.gcp;
  const resource = resourceConfig[resourceType]?.[provider] || '';

  return `# Generated by Callisto AI IaC Generator
# Provider: ${provider.toUpperCase()}
# Resource: ${resourceType}

${base}
${resource}
`;
}

function generatePulumiTemplate(provider: string, resourceType: string): string {
  const templates: Record<string, Record<string, string>> = {
    cloud_run: {
      gcp: `// Generated by Callisto AI IaC Generator
// Provider: GCP | Resource: Cloud Run

import * as pulumi from "@pulumi/pulumi";
import * as gcp from "@pulumi/gcp";

const config = new pulumi.Config();

const serviceName = config.require("serviceName");
const containerImage = config.require("containerImage");
const region = config.get("region") || "us-central1";
const memory = config.get("memory") || "512Mi";
const cpu = config.get("cpu") || "1";

// Create Cloud Run service
const service = new gcp.cloudrunv2.Service("service", {
    name: serviceName,
    location: region,
    template: {
        containers: [{
            image: containerImage,
            resources: {
                limits: {
                    cpu: cpu,
                    memory: memory,
                },
            },
            envs: [{
                name: "ENVIRONMENT",
                value: pulumi.getStack(),
            }],
        }],
        scaling: {
            minInstanceCount: 0,
            maxInstanceCount: 100,
        },
    },
    traffics: [{
        percent: 100,
        type: "TRAFFIC_TARGET_ALLOCATION_TYPE_LATEST",
    }],
});

// Allow unauthenticated access
const iamPolicy = new gcp.cloudrunv2.ServiceIamPolicy("public-access", {
    location: service.location,
    name: service.name,
    policyData: gcp.organizations.getIAMPolicy({
        bindings: [{
            role: "roles/run.invoker",
            members: ["allUsers"],
        }],
    }).then(p => p.policyData),
});

export const serviceUrl = service.uri;
export const serviceName_ = service.name;`,
      aws: `// Generated by Callisto AI IaC Generator
// Provider: AWS | Resource: ECS Fargate

import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

const config = new pulumi.Config();

const serviceName = config.require("serviceName");
const containerImage = config.require("containerImage");
const vpcId = config.require("vpcId");
const subnetIds = config.requireObject<string[]>("subnetIds");

// Create ECS Cluster
const cluster = new aws.ecs.Cluster("cluster", {
    name: \`\${serviceName}-cluster\`,
});

// Task execution role
const executionRole = new aws.iam.Role("executionRole", {
    assumeRolePolicy: aws.iam.assumeRolePolicyForPrincipal({
        Service: "ecs-tasks.amazonaws.com",
    }),
});

new aws.iam.RolePolicyAttachment("executionRolePolicy", {
    role: executionRole.name,
    policyArn: "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy",
});

// Task definition
const taskDefinition = new aws.ecs.TaskDefinition("task", {
    family: serviceName,
    cpu: "256",
    memory: "512",
    networkMode: "awsvpc",
    requiresCompatibilities: ["FARGATE"],
    executionRoleArn: executionRole.arn,
    containerDefinitions: pulumi.output([{
        name: serviceName,
        image: containerImage,
        portMappings: [{
            containerPort: 8080,
            hostPort: 8080,
        }],
        environment: [{
            name: "ENVIRONMENT",
            value: pulumi.getStack(),
        }],
    }]).apply(JSON.stringify),
});

// Security group
const securityGroup = new aws.ec2.SecurityGroup("sg", {
    vpcId: vpcId,
    ingress: [{
        protocol: "tcp",
        fromPort: 8080,
        toPort: 8080,
        cidrBlocks: ["0.0.0.0/0"],
    }],
    egress: [{
        protocol: "-1",
        fromPort: 0,
        toPort: 0,
        cidrBlocks: ["0.0.0.0/0"],
    }],
});

// ECS Service
const service = new aws.ecs.Service("service", {
    cluster: cluster.arn,
    taskDefinition: taskDefinition.arn,
    desiredCount: 1,
    launchType: "FARGATE",
    networkConfiguration: {
        subnets: subnetIds,
        securityGroups: [securityGroup.id],
        assignPublicIp: true,
    },
});

export const clusterName = cluster.name;
export const serviceName_ = service.name;`,
      azure: `// Generated by Callisto AI IaC Generator
// Provider: Azure | Resource: Container Apps

import * as pulumi from "@pulumi/pulumi";
import * as azure from "@pulumi/azure-native";

const config = new pulumi.Config();

const appName = config.require("appName");
const containerImage = config.require("containerImage");
const resourceGroupName = config.require("resourceGroupName");
const location = config.get("location") || "eastus";

// Container App Environment
const environment = new azure.app.ManagedEnvironment("environment", {
    resourceGroupName: resourceGroupName,
    location: location,
    environmentName: \`\${appName}-env\`,
});

// Container App
const app = new azure.app.ContainerApp("app", {
    resourceGroupName: resourceGroupName,
    location: location,
    containerAppName: appName,
    managedEnvironmentId: environment.id,
    configuration: {
        ingress: {
            external: true,
            targetPort: 8080,
            traffic: [{
                latestRevision: true,
                weight: 100,
            }],
        },
    },
    template: {
        containers: [{
            name: appName,
            image: containerImage,
            resources: {
                cpu: 0.5,
                memory: "1Gi",
            },
            env: [{
                name: "ENVIRONMENT",
                value: pulumi.getStack(),
            }],
        }],
        scale: {
            minReplicas: 0,
            maxReplicas: 10,
        },
    },
});

export const appUrl = app.configuration.apply(c => c?.ingress?.fqdn);
export const appName_ = app.name;`,
    },
  };

  return templates[resourceType]?.[provider] || templates.cloud_run.gcp;
}

function generateCloudFormationTemplate(provider: string, resourceType: string): string {
  if (provider !== 'aws') {
    return `# CloudFormation is only available for AWS resources
# Please select AWS as the provider to generate CloudFormation templates`;
  }

  const templates: Record<string, string> = {
    cloud_run: `# Generated by Callisto AI IaC Generator
# Provider: AWS | Resource: ECS Fargate
AWSTemplateFormatVersion: '2010-09-09'
Description: ECS Fargate Service

Parameters:
  ServiceName:
    Type: String
    Description: Name of the service
  
  ContainerImage:
    Type: String
    Description: Container image URI
  
  VpcId:
    Type: AWS::EC2::VPC::Id
    Description: VPC ID
  
  SubnetIds:
    Type: List<AWS::EC2::Subnet::Id>
    Description: Subnet IDs for the service
  
  EnvironmentName:
    Type: String
    Default: production
    Description: Environment name

Resources:
  ECSCluster:
    Type: AWS::ECS::Cluster
    Properties:
      ClusterName: !Sub "\${ServiceName}-cluster"
      ClusterSettings:
        - Name: containerInsights
          Value: enabled

  TaskExecutionRole:
    Type: AWS::IAM::Role
    Properties:
      AssumeRolePolicyDocument:
        Version: '2012-10-17'
        Statement:
          - Effect: Allow
            Principal:
              Service: ecs-tasks.amazonaws.com
            Action: sts:AssumeRole
      ManagedPolicyArns:
        - arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy

  TaskDefinition:
    Type: AWS::ECS::TaskDefinition
    Properties:
      Family: !Ref ServiceName
      Cpu: '256'
      Memory: '512'
      NetworkMode: awsvpc
      RequiresCompatibilities:
        - FARGATE
      ExecutionRoleArn: !GetAtt TaskExecutionRole.Arn
      ContainerDefinitions:
        - Name: !Ref ServiceName
          Image: !Ref ContainerImage
          PortMappings:
            - ContainerPort: 8080
          Environment:
            - Name: ENVIRONMENT
              Value: !Ref EnvironmentName
          LogConfiguration:
            LogDriver: awslogs
            Options:
              awslogs-group: !Ref LogGroup
              awslogs-region: !Ref AWS::Region
              awslogs-stream-prefix: ecs

  LogGroup:
    Type: AWS::Logs::LogGroup
    Properties:
      LogGroupName: !Sub "/ecs/\${ServiceName}"
      RetentionInDays: 30

  SecurityGroup:
    Type: AWS::EC2::SecurityGroup
    Properties:
      GroupDescription: Security group for ECS service
      VpcId: !Ref VpcId
      SecurityGroupIngress:
        - IpProtocol: tcp
          FromPort: 8080
          ToPort: 8080
          CidrIp: 0.0.0.0/0
      SecurityGroupEgress:
        - IpProtocol: '-1'
          CidrIp: 0.0.0.0/0

  ECSService:
    Type: AWS::ECS::Service
    Properties:
      ServiceName: !Ref ServiceName
      Cluster: !Ref ECSCluster
      TaskDefinition: !Ref TaskDefinition
      DesiredCount: 1
      LaunchType: FARGATE
      NetworkConfiguration:
        AwsvpcConfiguration:
          AssignPublicIp: ENABLED
          Subnets: !Ref SubnetIds
          SecurityGroups:
            - !Ref SecurityGroup

Outputs:
  ClusterName:
    Description: ECS Cluster Name
    Value: !Ref ECSCluster
  
  ServiceName:
    Description: ECS Service Name
    Value: !GetAtt ECSService.Name
  
  ServiceArn:
    Description: ECS Service ARN
    Value: !Ref ECSService`,
  };

  return templates[resourceType] || templates.cloud_run;
}

export default IaCGenerator;
