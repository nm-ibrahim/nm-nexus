import { useEffect, useRef, useState } from "react";
import { nativeService } from "../services/nativeService";
import type { CpuInfo, MemoryInfo, DiskInfo } from "../services/nativeService";

type NetworkSpeed = {
  download: number;
  upload: number;
};

function SystemHealthOverview() {
  const [cpu, setCpu] = useState<CpuInfo | null>(null);
  const [memory, setMemory] = useState<MemoryInfo | null>(null);
  const [disks, setDisks] = useState<DiskInfo[]>([]);
  const [networkSpeed, setNetworkSpeed] = useState<NetworkSpeed | null>(null);
  const [networkStatus, setNetworkStatus] = useState<
    "connected" | "disconnected" | "unavailable"
  >("unavailable");

  const previousNetwork = useRef<{
    received: number;
    transmitted: number;
    timestamp: number;
  } | null>(null);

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
        const interfaces = results[3].value;

        // Calculate network speeds independently.
        const received = interfaces.reduce(
          (total, item) => total + item.total_received,
          0,
        );

        const transmitted = interfaces.reduce(
          (total, item) => total + item.total_transmitted,
          0,
        );

        const timestamp = Date.now();
        const previous = previousNetwork.current;

        if (previous) {
          const elapsedSeconds = (timestamp - previous.timestamp) / 1000;

          if (elapsedSeconds > 0) {
            setNetworkSpeed({
              download:
                Math.max(0, received - previous.received) / elapsedSeconds,
              upload:
                Math.max(0, transmitted - previous.transmitted) /
                elapsedSeconds,
            });
          }
        }

        previousNetwork.current = {
          received,
          transmitted,
          timestamp,
        };

        // Check internet connectivity separately.
        try {
          const statusResult = await nativeService.getNetworkStatus();

          if (active) {
            setNetworkStatus(statusResult);
          }
        } catch (error) {
          console.error("Network status check failed:", error);

          if (active) {
            setNetworkStatus("unavailable");
          }
        }
      } else {
        if (active) {
          setNetworkStatus("unavailable");
        }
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

  const storageUsed = disks.reduce((total, disk) => total + disk.used_space, 0);

  const storageTotal = disks.reduce(
    (total, disk) => total + disk.total_space,
    0,
  );

  const storagePercentage =
    storageTotal > 0 ? (storageUsed / storageTotal) * 100 : null;

  const getHealthStatus = (value: number | null, threshold: number) => {
    if (value === null) return "Unavailable";

    return value >= threshold ? "High" : "Normal";
  };

  const getStatusClass = (status: string) => {
    if (status === "High") return "high";
    if (status === "Normal") return "normal";
    return "unavailable";
  };

  const cpuStatus = getHealthStatus(cpu?.usage_percentage ?? null, 80);

  const memoryStatus = getHealthStatus(memory?.usage_percentage ?? null, 85);

  const storageStatus = getHealthStatus(storagePercentage, 90);

  const networkLabel =
    networkStatus === "connected"
      ? "Connected"
      : networkStatus === "disconnected"
        ? "Disconnected"
        : "Unavailable";

  return (
    <section className="device-health">
      <div className="section-heading">
        <h2>Device Health</h2>
        <span>Live performance</span>
      </div>

      <div className="device-health-grid">
        <article className="health-card">
          <span>PROCESSOR</span>
          <span className={`health-status ${getStatusClass(cpuStatus)}`}>
            {cpuStatus}
          </span>
          <strong>{cpu ? `${cpu.usage_percentage.toFixed(1)}%` : "--"}</strong>
          <p>CPU usage</p>
        </article>

        <article className="health-card">
          <span>MEMORY</span>
          <span className={`health-status ${getStatusClass(memoryStatus)}`}>
            {memoryStatus}
          </span>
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
          <span className={`health-status ${getStatusClass(storageStatus)}`}>
            {storageStatus}
          </span>
          <strong>
            {storagePercentage !== null
              ? `${storagePercentage.toFixed(1)}%`
              : "--"}
          </strong>
          <p>{disks.length} storage device(s)</p>
        </article>

        <article className="health-card">
          <span>NETWORK</span>
          <span
            className={`health-status ${
              networkLabel === "Connected" ? "normal" : "unavailable"
            }`}
          >
            {networkLabel}
          </span>
          <strong>
            {networkSpeed ? formatSpeed(networkSpeed.download) : "--"}
          </strong>
          <p>
            Download:{" "}
            {networkSpeed ? formatSpeed(networkSpeed.download) : "Waiting..."}
          </p>
          <p>
            Upload:{" "}
            {networkSpeed ? formatSpeed(networkSpeed.upload) : "Waiting..."}
          </p>
        </article>
      </div>
    </section>
  );
}

export default SystemHealthOverview;
