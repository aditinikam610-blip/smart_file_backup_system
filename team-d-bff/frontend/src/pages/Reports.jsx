// frontend/src/pages/Reports.jsx
import React, { useEffect, useState, useCallback } from "react";
import { api } from "../services/api";
import { useLiveStream } from "../hooks/useLiveStream";
import { PageHeader } from "../components/common/PageHeader";
import { Card } from "../components/common/Card";
import { Badge } from "../components/common/Badge";
import { Button } from "../components/common/Button";
import { SkeletonCard, SkeletonTable } from "../components/common/Skeleton";
import { StateMessage } from "../components/common/StateMessage";
import { BarChart3, Download, HardDrive, ShieldCheck, Database } from "lucide-react";

export function Reports() {
  const [activeTab, setActiveTab] = useState("storage");
  const [storageData, setStorageData] = useState(null);
  const [backupData, setBackupData] = useState(null);
  const [integrityData, setIntegrityData] = useState(null);
  const [reportErrors, setReportErrors] = useState({});

  const [loading, setLoading] = useState(true);

  const fetchReports = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    const [storageResult, backupResult, integrityResult] =
      await Promise.allSettled([
        api.getStorageReport(),
        api.getBackupReport(),
        api.getIntegrityReport(),
      ]);

    const storage = storageResult.status === "fulfilled"
      ? storageResult.value
      : null;
    const backups = backupResult.status === "fulfilled"
      ? backupResult.value
      : null;
    const integrity = integrityResult.status === "fulfilled"
      ? integrityResult.value
      : null;

    setStorageData(storage);
    setBackupData(backups);
    setIntegrityData(integrity);
    setReportErrors({
      storage:
        storageResult.status === "rejected"
          ? storageResult.reason?.message || "Storage report unavailable."
          : storage?.available === false
            ? "Team C returned no supported storage usage fields."
            : null,
      backups:
        backupResult.status === "rejected"
          ? backupResult.reason?.message || "Backup report unavailable."
          : backups?.backups_available === false
            ? backups.backup_history_reason || "Backup history is unavailable."
            : null,
      integrity:
        integrityResult.status === "rejected"
          ? integrityResult.reason?.message || "Integrity report unavailable."
          : integrity?.available === false
            ? integrity.reason || "Integrity results are unavailable."
            : null,
    });
    if (showLoading) setLoading(false);
  };

  const handleLiveEvent = useCallback((event) => {
    if (["backup_updated", "restore_updated", "file_uploaded"].includes(event.type)) {
      fetchReports(false);
    }
  }, []);

  useLiveStream(handleLiveEvent);

  useEffect(() => {
    fetchReports(true);
  }, []);

  const exportCSV = (dataObj, filename) => {
    const jsonStr = JSON.stringify(dataObj, null, 2);
    const blob = new Blob([jsonStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}.json`;
    a.click();
  };

  return (
    <div>
      <PageHeader
        title="Enterprise System Reports"
        subtitle="Analytical insights into storage utilization, job scheduling, and chunk integrity."
        action={
          <Button
            variant="secondary"
            size="sm"
            icon={Download}
            onClick={() => exportCSV({ storageData, backupData, integrityData }, "system_report")}
          >
            Export Report Data
          </Button>
        }
      />

      {/* Navigation Tabs */}
      <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        <button
          className={`btn ${activeTab === "storage" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setActiveTab("storage")}
        >
          <HardDrive size={16} />
          Storage Report
        </button>
        <button
          className={`btn ${activeTab === "backups" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setActiveTab("backups")}
        >
          <Database size={16} />
          Backup Activity
        </button>
        <button
          className={`btn ${activeTab === "integrity" ? "btn-primary" : "btn-secondary"}`}
          onClick={() => setActiveTab("integrity")}
        >
          <ShieldCheck size={16} />
          Integrity & Dedup
        </button>
      </div>

      {loading ? (
        <div>
          <div className="kpi-grid">
            <SkeletonCard />
            <SkeletonCard />
          </div>
          <SkeletonTable rows={4} />
        </div>
      ) : (
        <div>
          {/* TAB 1: STORAGE REPORT */}
          {activeTab === "storage" && (
            <div>
              <div className="kpi-grid" style={{ marginBottom: 20 }}>
                <Card>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Storage Consumed</div>
                  <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>
                    {typeof storageData?.used_gb === "number"
                      ? `${storageData.used_gb.toFixed(2)} GB`
                      : "N/A"}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
                    Total Capacity: {typeof storageData?.total_gb === "number"
                      ? `${storageData.total_gb.toFixed(2)} GB`
                      : "N/A"}
                  </div>
                </Card>
                <Card>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Deduplication Savings</div>
                  <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4, color: "var(--success)" }}>
                    {typeof storageData?.dedup_savings_pct === "number"
                      ? `${storageData.dedup_savings_pct}%`
                      : "N/A"}
                  </div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
                    Overall deduplication ratio
                  </div>
                </Card>
              </div>

              {reportErrors.storage && (
                <StateMessage
                  type="warning"
                  title="Storage Metric Unavailable"
                  message={reportErrors.storage}
                />
              )}

              <Card title="Storage History Series" icon={BarChart3}>
                {storageData?.series && storageData.series.length > 0 ? (
                  <div className="table-container">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Used Storage (GB)</th>
                          <th>Saved Storage (GB)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {storageData.series.map((item, i) => (
                          <tr key={i}>
                            <td>{item.date}</td>
                            <td>{item.used_gb} GB</td>
                            <td style={{ color: "var(--success)", fontWeight: 600 }}>{item.saved_gb} GB</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <StateMessage message="No historical storage series available." />
                )}
              </Card>
            </div>
          )}

          {/* TAB 2: BACKUP ACTIVITY REPORT */}
          {activeTab === "backups" && (
            <div>
              {reportErrors.backups && (
                <StateMessage
                  type="warning"
                  title="Backup History Unavailable"
                  message={reportErrors.backups}
                />
              )}
              <div className="kpi-grid" style={{ marginBottom: 20 }}>
                <Card>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Total Executed Backups</div>
                  <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4 }}>{backupData?.total_backups ?? "N/A"}</div>
                </Card>
                <Card>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Completed Backups</div>
                  <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4, color: "var(--success)" }}>
                    {backupData?.completed ?? "N/A"}
                  </div>
                </Card>
                <Card>
                  <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Failed Jobs</div>
                  <div style={{ fontSize: 24, fontWeight: 700, marginTop: 4, color: "var(--danger)" }}>
                    {backupData?.failed ?? "N/A"}
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* TAB 3: INTEGRITY REPORT */}
          {activeTab === "integrity" && (
            <div>
              {reportErrors.integrity && (
                <StateMessage
                  type="warning"
                  title="Integrity Results Unavailable"
                  message={reportErrors.integrity}
                />
              )}
              <Card title="Chunk Verification & Merkle Verification" icon={ShieldCheck}>
                {integrityData?.verification_results && integrityData.verification_results.length > 0 ? (
                  <div className="table-container">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Backup ID</th>
                          <th>Expected Merkle Root</th>
                          <th>Actual Merkle Root</th>
                          <th>Verified Chunks</th>
                          <th>Corrupted Chunks</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {integrityData.verification_results.map((res, i) => (
                          <tr key={i}>
                            <td style={{ fontFamily: "monospace" }}>{res.backup_id}</td>
                            <td style={{ fontFamily: "monospace", fontSize: 12 }}>
                              {res.expected_merkle_root ?? "N/A"}
                            </td>
                            <td style={{ fontFamily: "monospace", fontSize: 12 }}>
                              {res.actual_merkle_root ?? res.merkle_root ?? "N/A"}
                            </td>
                            <td>{res.verified_chunk_count ?? res.verified_chunks ?? "N/A"}</td>
                            <td>{res.corrupted_chunk_count ?? res.corrupted_chunks ?? "N/A"}</td>
                            <td>
                              <Badge
                                variant={
                                  res.verified === true && res.status === "VERIFIED"
                                    ? "success"
                                    : "danger"
                                }
                              >
                                {res.verified === true && res.status === "VERIFIED"
                                  ? "VERIFIED"
                                  : res.status === "FAILED" || res.verified === false
                                    ? "FAILED"
                                    : "UNVERIFIED"}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <StateMessage
                    title="No Integrity Results"
                    message="No Team B integrity results are available for the selected backup records."
                  />
                )}
              </Card>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
