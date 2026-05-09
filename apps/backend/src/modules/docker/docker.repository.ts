import Docker, { ContainerInfo } from "dockerode";

import { AppEnv } from "../../config/env";
import { DockerContainerSummary, DockerPort } from "./docker.types";

export class DockerRepository {
  private readonly client: Docker;

  constructor(env: AppEnv) {
    this.client = new Docker({ socketPath: env.DOCKER_SOCKET_PATH });
  }

  async listContainers(all: boolean): Promise<DockerContainerSummary[]> {
    const containers = await this.client.listContainers({ all });
    return containers.map((container) => this.toSummary(container));
  }

  private toSummary(container: ContainerInfo): DockerContainerSummary {
    return {
      containerId: container.Id,
      containerName: this.normalizeName(container.Names?.[0]),
      image: container.Image,
      status: container.Status ?? "unknown",
      state: container.State ?? "unknown",
      ports: (container.Ports ?? []).map((port): DockerPort => ({
        privatePort: port.PrivatePort,
        publicPort: port.PublicPort,
        type: port.Type
      }))
    };
  }

  private normalizeName(name?: string): string {
    if (!name) {
      return "unknown";
    }
    return name.startsWith("/") ? name.slice(1) : name;
  }
}
