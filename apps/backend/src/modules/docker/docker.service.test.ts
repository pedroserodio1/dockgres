import { describe, expect, it, vi } from "vitest";

import { DockerRepository } from "./docker.repository";
import { DockerService } from "./docker.service";
import { DockerContainerSummary } from "./docker.types";

function createContainer(partial: Partial<DockerContainerSummary>): DockerContainerSummary {
  return {
    containerId: "id-1",
    containerName: "postgres-main",
    image: "postgres:16",
    status: "Up",
    state: "running",
    ports: [{ privatePort: 5432, type: "tcp" }],
    ...partial
  };
}

describe("DockerService", () => {
  it("deve filtrar por nome no endpoint de containers", async () => {
    const repository = {
      listContainers: vi.fn().mockResolvedValue([
        createContainer({ containerName: "postgres-main" }),
        createContainer({ containerId: "id-2", containerName: "redis-cache", image: "redis:7" })
      ])
    } as unknown as DockerRepository;

    const service = new DockerService(repository);
    const result = await service.getContainers(true, "post");

    expect(repository.listContainers).toHaveBeenCalledWith(false);
    expect(result).toHaveLength(1);
    expect(result[0].containerName).toBe("postgres-main");
  });

  it("deve identificar candidatos postgres por imagem ou porta", async () => {
    const repository = {
      listContainers: vi.fn().mockResolvedValue([
        createContainer({ containerName: "db-by-image", image: "postgis/postgis:latest" }),
        createContainer({
          containerId: "id-3",
          containerName: "db-by-port",
          image: "custom-db:latest",
          ports: [{ privatePort: 5432, type: "tcp" }]
        }),
        createContainer({
          containerId: "id-4",
          containerName: "not-db",
          image: "nginx:latest",
          ports: [{ privatePort: 80, type: "tcp" }]
        })
      ])
    } as unknown as DockerRepository;

    const service = new DockerService(repository);
    const result = await service.getPostgresCandidates(true);

    expect(result).toHaveLength(2);
    expect(result.map((item) => item.containerName)).toEqual(["db-by-image", "db-by-port"]);
  });
});
