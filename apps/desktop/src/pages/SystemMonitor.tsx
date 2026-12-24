import { useCallback, useEffect, useRef, useState } from "react";
import {
  nativeService,
  type MemoryInfo,
  type CpuInfo,
  type DiskInfo,
  type BatteryInfo,
  type DeviceInfo,
  type NetworkInfo,
  type NetworkSpeed,
} from "../services/nativeService";

interface ProgressBarProps {
  value: number;
  label: string;
}

function ProgressBar({ value, label }: ProgressBarProps) {
  const safeValue = Math.min(100, Math.max(0, value));

  return (
    <div className="monitor-progress">
      <div className="monitor-progress-heading">
        <span>{label}</span>
        <strong>{safeValue.toFixed(1)}%</strong>
      </div>

      <div className="monitor-progress-track">
        <div
          className="monitor-progress-fill"
          style={{ width: `${safeValue}%` }}
        />
      </div>
    </div>
  );
}

function SystemMonitor() {
  const [device, setDevice] = useState<DeviceInfo | null>(null);
  const [memory, setMemory] = useState<MemoryInfo | null>(null);
  const [cpu, setCpu] = useState<CpuInfo | null>(null);

  const [cpuHistory, setCpuHistory] = useState<number[]>([]);
  const [memoryHistory, setMemoryHistory] = useState<number[]>([]);

  const [diskHistory, setDiskHistory] = useState<Record<string, number[]>>({});

  const [disks, setDisks] = useState<DiskInfo[]>([]);
  const [batteries, setBatteries] = useState<BatteryInfo[]>([]);

  const [networks, setNetworks] = useState<NetworkSpeed[]>([]);

  const [networkHistory, setNetworkHistory] = useState<
    Record<string, { download: number; upload: number }[]>
  >({});

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const previousNetworkReadings = useRef<
    Record<
      string,
      {
        received: number;
        transmitted: number;
        timestamp: number;
      }
    >
  >({});

  const [errors, setErrors] = useState<string[]>([]);

  const loadSystemData = useCallback(async () => {
    setIsRefreshing(true);

    try {
      const results = await Promise.allSettled([
        nativeService.getDeviceInfo(),
        nativeService.getMemoryInfo(),
        nativeService.getCpuInfo(),
        nativeService.getDiskInfo(),
        nativeService.getBatteryInfo(),
        nativeService.getNetworkInfo(),
      ]);
      const messages: string[] = [];

      if (results[0].status === "fulfilled") {
        setDevice(results[0].value);
      } else messages.push("Device information unavailable.");

      if (results[1].status === "fulfilled") {
        const memoryData = results[1].value;

        setMemory(memoryData);

        setMemoryHistory((previous) =>
          [...previous, memoryData.usage_percentage].slice(-60),
        );
      } else {
        messages.push("Memory information unavailable.");
      }

      if (results[2].status === "fulfilled") {
        const cpuData = results[2].value;

        setCpu(cpuData);

        setCpuHistory((previous) =>
          [...previous, cpuData.usage_percentage].slice(-60),
        );
      } else {
        messages.push("CPU information unavailable.");
      }

      if (results[3].status === "fulfilled") {
        const diskData = results[3].value;

        setDisks(diskData);

        setDiskHistory((previous) => {
          const updated = { ...previous };

          diskData.forEach((disk) => {
            updated[disk.mount_point] = [
              ...(previous[disk.mount_point] || []),
              disk.usage_percentage,
            ].slice(-60);
          });

          return updated;
        });
      } else {
        messages.push("Disk information unavailable.");
      }

      if (results[4].status === "fulfilled") {
        setBatteries(results[4].value);
      } else messages.push("Battery information unavailable.");

      if (results[5].status === "fulfilled") {
        const networkData = results[5].value;
        const now = Date.now();

        const currentNetworks: NetworkSpeed[] = networkData.map(
          (network: NetworkInfo) => {
            const previous = previousNetworkReadings.current[network.name];

            let downloadSpeed = 0;
            let uploadSpeed = 0;

            if (previous) {
              const elapsed = (now - previous.timestamp) / 1000;

              if (elapsed > 0) {
                downloadSpeed =
                  Math.max(0, network.total_received - previous.received) /
                  elapsed;

                uploadSpeed =
                  Math.max(
                    0,
                    network.total_transmitted - previous.transmitted,
                  ) / elapsed;
              }
            }

            previousNetworkReadings.current[network.name] = {
              received: network.total_received,
              transmitted: network.total_transmitted,
              timestamp: now,
            };

            return {
              name: network.name,
              download_speed: downloadSpeed,
              upload_speed: uploadSpeed,
              total_received: network.total_received,
              total_transmitted: network.total_transmitted,
            };
          },
        );

        setNetworks(currentNetworks);

        setNetworkHistory((previous) => {
          const updated = { ...previous };

          currentNetworks.forEach((network) => {
            updated[network.name] = [
              ...(previous[network.name] || []),
              {
                download: network.download_speed,
                upload: network.upload_speed,
              },
            ].slice(-60);
          });

          return updated;
        });
      } else {
        messages.push("Network information unavailable.");
      }
      setErrors(messages);
      setLastUpdated(new Date());
    } catch (error) {
      console.error("System monitoring refresh failed:", error);
      setErrors(["Unable to refresh system information."]);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadSystemData();
    }, 0);

    const interval = window.setInterval(() => {
      void loadSystemData();
    }, 5000);

    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, [loadSystemData]);

  const formatGB = (bytes: number) => (bytes / 1024 ** 3).toFixed(2);

  const formatNetworkSpeed = (bytesPerSecond: number) => {
    if (bytesPerSecond >= 1024 ** 2) {
      return `${(bytesPerSecond / 1024 ** 2).toFixed(2)} MB/s`;
    }

    if (bytesPerSecond >= 1024) {
      return `${(bytesPerSecond / 1024).toFixed(2)} KB/s`;
    }

    return `${bytesPerSecond.toFixed(0)} B/s`;
  };

  return (
    <div className="system-monitor">
      <header className="page-header">
        <div className="monitor-header-content">
          <div>
            <p className="welcome-label">DEVICE MANAGEMENT</p>
            <h1>System Monitor</h1>
            <p>Monitor your device's hardware and system performance.</p>
          </div>

          <button
            className="monitor-refresh-button"
            onClick={() => void loadSystemData()}
            disabled={isRefreshing}
          >
            {isRefreshing ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        <div className="monitor-update-status">
          <span
            className={`monitor-status-dot ${isRefreshing ? "refreshing" : ""}`}
          />

          {isRefreshing
            ? "Updating system information..."
            : lastUpdated
              ? `Last updated: ${lastUpdated.toLocaleTimeString()}`
              : "Waiting for system information..."}
        </div>
      </header>

      {errors.length > 0 && (
        <div className="system-errors">
          {errors.map((error) => (
            <p key={error}>{error}</p>
          ))}
        </div>
      )}

      <section className="system-overview">
        <div className="section-heading">
          <h2>Hardware Performance</h2>
          <span>Live monitoring · Refreshes every 5 seconds</span>
        </div>

        <div className="system-grid">
          <article className="system-card">
            <h3>Processor</h3>

            {cpu ? (
              <>
                <p>{cpu.brand}</p>
                <p>Logical cores: {cpu.logical_cores}</p>

                <ProgressBar
                  value={cpu.usage_percentage}
                  label="Overall usage"
                />

                <div className="cpu-history">
                  <div className="cpu-history-heading">
                    <h4>Usage History</h4>
                    <span>Last 5 minutes</span>
                  </div>

                  <svg
                    viewBox="0 0 300 100"
                    preserveAspectRatio="none"
                    className="cpu-history-chart"
                  >
                    {[25, 50, 75].map((line) => (
                      <line
                        key={line}
                        x1="0"
                        y1={100 - line}
                        x2="300"
                        y2={100 - line}
                        className="cpu-history-gridline"
                      />
                    ))}

                    {cpuHistory.length > 1 && (
                      <polyline
                        points={cpuHistory
                          .map((value, index) => {
                            const x = (index / 59) * 300;
                            const y = 100 - Math.min(100, Math.max(0, value));
                            return `${x},${y}`;
                          })
                          .join(" ")}
                        className="cpu-history-line"
                      />
                    )}
                  </svg>

                  <div className="cpu-history-footer">
                    <span>{cpuHistory.length} readings</span>
                    <span>5-second intervals</span>
                  </div>
                </div>

                <details className="cpu-cores-details">
                  <summary>
                    Individual cores
                    <span>{cpu.cores.length} cores</span>
                  </summary>

                  <div className="cpu-cores-list">
                    {cpu.cores.map((core) => (
                      <ProgressBar
                        key={core.name}
                        value={core.usage_percentage}
                        label={core.name}
                      />
                    ))}
                  </div>
                </details>
              </>
            ) : (
              <p>Loading CPU information...</p>
            )}
          </article>

          <article className="system-card">
            <h3>Memory</h3>

            {memory ? (
              <>
                <p>Used: {formatGB(memory.used_memory)} GB</p>
                <p>Total: {formatGB(memory.total_memory)} GB</p>
                <p>Available: {formatGB(memory.available_memory)} GB</p>

                <ProgressBar
                  value={memory.usage_percentage}
                  label="Memory usage"
                />

                <div className="cpu-history">
                  <div className="cpu-history-heading">
                    <h4>Usage History</h4>
                    <span>Last 5 minutes</span>
                  </div>

                  <svg
                    viewBox="0 0 300 100"
                    preserveAspectRatio="none"
                    className="cpu-history-chart"
                  >
                    {[25, 50, 75].map((line) => (
                      <line
                        key={line}
                        x1="0"
                        y1={100 - line}
                        x2="300"
                        y2={100 - line}
                        className="cpu-history-gridline"
                      />
                    ))}

                    {memoryHistory.length > 1 && (
                      <polyline
                        points={memoryHistory
                          .map((value, index) => {
                            const x = (index / 59) * 300;
                            const y = 100 - Math.min(100, Math.max(0, value));
                            return `${x},${y}`;
                          })
                          .join(" ")}
                        className="cpu-history-line"
                      />
                    )}
                  </svg>

                  <div className="cpu-history-footer">
                    <span>{memoryHistory.length} readings</span>
                    <span>5-second intervals</span>
                  </div>
                </div>
              </>
            ) : (
              <p>Loading memory information...</p>
            )}
          </article>

          <article className="system-card">
            <h3>Storage</h3>

            {disks.length > 0 ? (
              disks.map((disk) => (
                <div key={disk.mount_point}>
                  <h4>{disk.mount_point}</h4>
                  <p>{disk.name || "Local disk"}</p>
                  <p>File system: {disk.file_system}</p>
                  <p>Used: {formatGB(disk.used_space)} GB</p>
                  <p>Available: {formatGB(disk.available_space)} GB</p>
                  <p>Total: {formatGB(disk.total_space)} GB</p>

                  <ProgressBar
                    value={disk.usage_percentage}
                    label="Storage usage"
                  />

                  <div className="cpu-history">
                    <div className="cpu-history-heading">
                      <h4>Usage History</h4>
                      <span>Last 5 minutes</span>
                    </div>

                    <svg
                      viewBox="0 0 300 100"
                      preserveAspectRatio="none"
                      className="cpu-history-chart"
                    >
                      {[25, 50, 75].map((line) => (
                        <line
                          key={line}
                          x1="0"
                          y1={100 - line}
                          x2="300"
                          y2={100 - line}
                          className="cpu-history-gridline"
                        />
                      ))}

                      {(diskHistory[disk.mount_point] || []).length > 1 && (
                        <polyline
                          points={(diskHistory[disk.mount_point] || [])
                            .map((value, index) => {
                              const x = (index / 59) * 300;
                              const y = 100 - Math.min(100, Math.max(0, value));
                              return `${x},${y}`;
                            })
                            .join(" ")}
                          className="cpu-history-line"
                        />
                      )}
                    </svg>

                    <div className="cpu-history-footer">
                      <span>
                        {(diskHistory[disk.mount_point] || []).length} readings
                      </span>
                      <span>5-second intervals</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p>Loading disk information...</p>
            )}
          </article>

          <article className="system-card">
            <h3>Battery</h3>
            {batteries.length > 0 ? (
              batteries.map((battery, index) => (
                <div key={index}>
                  <ProgressBar
                    value={battery.percentage}
                    label="Battery charge"
                  />
                  <p>Status: {battery.state}</p>
                  <p>Charging: {battery.is_charging ? "Yes" : "No"}</p>
                  <p>Full capacity: {battery.energy_full.toFixed(2)} Wh</p>
                  <p>
                    Design capacity: {battery.energy_full_design.toFixed(2)} Wh
                  </p>
                  <p>Power rate: {battery.power.toFixed(2)} W</p>
                </div>
              ))
            ) : (
              <p>No battery detected or information unavailable.</p>
            )}
          </article>

          <article className="system-card">
            <h3>Network</h3>

            {networks.length > 0 ? (
              networks.map((network) => {
                const history = networkHistory[network.name] || [];

                const maxSpeed = Math.max(
                  1,
                  ...history.flatMap((point) => [point.download, point.upload]),
                );

                const createPoints = (key: "download" | "upload") =>
                  history
                    .map((point, index) => {
                      const x =
                        history.length > 1
                          ? (index / (history.length - 1)) * 300
                          : 300;

                      const y = 100 - (point[key] / maxSpeed) * 100;

                      return `${x},${y}`;
                    })
                    .join(" ");

                return (
                  <div key={network.name} className="network-interface">
                    <h4>{network.name}</h4>

                    <div className="network-speed-details">
                      <p>
                        <span>Download</span>
                        <strong>
                          {formatNetworkSpeed(network.download_speed)}
                        </strong>
                      </p>

                      <p>
                        <span>Upload</span>
                        <strong>
                          {formatNetworkSpeed(network.upload_speed)}
                        </strong>
                      </p>
                    </div>

                    <p>
                      Total received:{" "}
                      {formatGB(network.total_received / 1024 ** 3)} GB
                    </p>

                    <p>
                      Total transmitted:{" "}
                      {formatGB(network.total_transmitted / 1024 ** 3)} GB
                    </p>

                    <h4>Network History</h4>

                    <div className="network-history">
                      <svg viewBox="0 0 300 100" preserveAspectRatio="none">
                        {[25, 50, 75].map((line) => (
                          <line
                            key={line}
                            x1="0"
                            y1={line}
                            x2="300"
                            y2={line}
                            className="cpu-history-gridline"
                          />
                        ))}

                        <polyline
                          points={createPoints("download")}
                          className="network-download-line"
                        />

                        <polyline
                          points={createPoints("upload")}
                          className="network-upload-line"
                        />
                      </svg>
                    </div>

                    <div className="network-history-legend">
                      <span>Download</span>
                      <span>Upload</span>
                    </div>
                  </div>
                );
              })
            ) : (
              <p>No network interfaces detected.</p>
            )}
          </article>
        </div>
      </section>

      <section className="system-overview">
        <div className="section-heading">
          <h2>Device Information</h2>
        </div>

        <div className="system-grid">
          <article className="system-card">
            <span className="system-indicator"></span>
            <div>
              <h3>Device Information</h3>

              {device ? (
                <>
                  <p>Device name: {device.hostname}</p>
                  <p>Operating system: {device.operating_system}</p>
                  <p>OS version: {device.os_version}</p>
                  <p>Architecture: {device.architecture}</p>
                  <p>Application: {device.app_name}</p>
                  <p>Application version: {device.app_version}</p>
                  <p>Environment: {device.environment}</p>
                </>
              ) : (
                <p>Loading device information...</p>
              )}
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}

export default SystemMonitor;
