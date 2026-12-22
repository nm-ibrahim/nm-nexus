
import { useEffect, useState } from "react";
import { nativeService } from "../services/nativeService";
import type {
  CpuInfo,
  MemoryInfo,
  DiskInfo,
  NetworkInfo,
} from "../services/nativeService";

function SystemHealthOverview() {
  const [cpu, setCpu] = useState<CpuInfo | null>(null);
  const [memory, setMemory] = useState<MemoryInfo | null>(null);
  const [disks, setDisks] = useState<DiskInfo[]>([]);
  const [network, setNetwork] = useState<NetworkInfo[]>([]);

  useEffect(() => {
    let active = true;

    const loadHealth = async () => {
      const results = await Promise.allSettled([
        nativeService.getCpuInfo(),
        nativeService.getMemoryInfo(),
        nativeService.getDiskInfo(),
        nativeService.getNetworkInfo(),
      ]);

      if (!active) return;

      if (results[0].status === "fulfilled") {
        setCpu(results[0].value);
      }

      if (results[1].status === "fulfilled") {
        setMemory(results[1].value);
      }

      if (results[2].status === "fulfilled") {
        setDisks(results[2].value);
      }

      if (results[3].status === "fulfilled") {
        setNetwork(results[3].value);
      }
    };

    const timeout = window.setTimeout(() => {
      void loadHealth();
    }, 0);

    const interval = window.setInterval(() => {
      void loadHealth();
    }, 5000);

    return () => {
      active = false;
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, []);

  const formatSpeed = (bytes: number) => {
    if (bytes >= 1024 ** 2) {
      return `${(bytes / 1024 ** 2).toFixed(2)} MB/s`;
    }

    if (bytes >= 1024) {
      return `${(bytes / 1024).toFixed(2)} KB/s`;
    }

    return `${bytes.toFixed(0)} B/s`;
  };

  const storageUsed = disks.reduce(
    (total, disk) => total + disk.used_space,
    0,
  );

  const storageTotal = disks.reduce(
    (total, disk) => total + disk.total_space,
    0,
  );

  const storagePercentage =
    storageTotal > 0 ? (storageUsed / storageTotal) * 100 : null;

  return (
    <section className="device-health">
      <div className="section-heading">
        <h2>Device Health</h2>
        <span>Live performance</span>
      </div>

      <div className="device-health-grid">
        <article className="health-card">
          <span>PROCESSOR</span>
          <strong>{cpu ? `${cpu.usage_percentage.toFixed(1)}%` : "--"}</strong>
          <p>CPU usage</p>
        </article>

        <article className="health-card">
          <span>MEMORY</span>
          <strong>
            {memory ? `${memory.usage_percentage.toFixed(1)}%` : "--"}
          </strong>
          <p>
            {memory
              ? `${(memory.used_memory / 1024 ** 3).toFixed(2)} GB used`
              : "Waiting for data..."}
          </p>
        </article>

        <article className="health-card">
          <span>STORAGE</span>
          <strong>
            {storagePercentage !== null
              ? `${storagePercentage.toFixed(1)}%`
              : "--"}
          </strong>
          <p>{disks.length} storage device(s)</p>
        </article>

        <article className="health-card">
          <span>NETWORK</span>
          <strong>
            {formatSpeed(
              network.reduce(
                (total, item) => total + item.total_received,
                0,
              ),
            )}
          </strong>
          <p>Total received</p>
        </article>
      </div>
    </section>
  );
}

export default SystemHealthOverview;
