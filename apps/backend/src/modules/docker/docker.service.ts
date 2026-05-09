import { DockerRepository } from "./docker.repository";
import { DockerContainerSummary, DockerPostgresCandidate } from "./docker.types";

export class DockerService {
  constructor(private readonly dockerRepository: DockerRepository) {}

  async getContainers(runningOnly?: boolean, name?: string): Promise<DockerContainerSummary[]> {
    const containers = await this.dockerRepository.listContainers(!runningOnly);
    return this.filterByName(containers, name);
  }

  async getPostgresCandidates(runningOnly?: boolean): Promise<DockerPostgresCandidate[]> {
    const containers = await this.dockerRepository.listContainers(!runningOnly);
    return containers
      .map((container) => ({
        ...container,
        postgresHints: this.detectPostgresHint(container)
      }))
      .filter((container) => container.postgresHints.possible);
  }

  private filterByName(containers: DockerContainerSummary[], name?: string): DockerContainerSummary[] {
    if (!name) {
      return containers;
    }

    const normalizedName = name.toLowerCase();
    return containers.filter((container) =>
      container.containerName.toLowerCase().includes(normalizedName)
    );
  }

  private detectPostgresHint(container: DockerContainerSummary) {
    const image = container.image.toLowerCase();
    if (image.includes("postgres") || image.includes("postgis")) {
      return { possible: true, reason: "IMAGE_MATCH" as const };
    }

    const hasDefaultPort = container.ports.some((port) => port.privatePort === 5432);
    if (hasDefaultPort) {
      return { possible: true, reason: "PORT_5432_EXPOSED" as const };
    }

    return { possible: false };
  }
}
