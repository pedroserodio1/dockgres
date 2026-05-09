export type DockerPort = {
  privatePort: number;
  publicPort?: number;
  type: string;
};

export type DockerContainerSummary = {
  containerId: string;
  containerName: string;
  image: string;
  status: string;
  state: string;
  ports: DockerPort[];
};

export type PostgresHints = {
  possible: boolean;
  reason?: "IMAGE_MATCH" | "PORT_5432_EXPOSED" | "ENV_MATCH";
};

export type DockerPostgresCandidate = DockerContainerSummary & {
  postgresHints: PostgresHints;
};
