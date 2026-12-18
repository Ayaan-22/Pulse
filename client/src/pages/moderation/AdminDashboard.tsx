import { useCallback, useEffect, useState } from "react";
import { useAuthStore } from "../../store/useAuthStore";
import api, { errorMessage } from "../../lib/api";
import { Button } from "../../components/ui/Button";
import { Select } from "../../components/ui/Select";
import { motion } from "framer-motion";
import { Ban, MessageSquare, Shield, TrendingUp, Clock } from "lucide-react";
import toast from "react-hot-toast";

interface Report {
  _id: string;
  reportedBy: { _id?: string; username: string; email: string };
  reportedUser: { _id?: string; username: string; email: string };
  type: string;
  reason: string;
  status: string;
  severity: number;
  createdAt: string;
}

interface Stats {
  pendingReports: number;
  activeBans: number;
  activeMutes: number;
  reportsLast24h: number;
}

export default function AdminDashboard() {
  const { user } = useAuthStore();
  const [reports, setReports] = useState<Report[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("pending");

  const fetchReports = useCallback(async () => {
    try {
      const { data } = await api.get(
        `/moderation/reports?status=${statusFilter}&limit=50`,
      );
      setReports(data);
    } catch (error) {
      console.error("Failed to fetch reports", error);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  const fetchStats = async () => {
    try {
      const { data } = await api.get("/moderation/stats");
      setStats(data);
    } catch (error) {
      console.error("Failed to fetch stats", error);
    }
  };

  useEffect(() => {
    if (!user?.isAdmin && !user?.isModerator) return;
    void fetchReports();
    void fetchStats();
  }, [fetchReports, user?.isAdmin, user?.isModerator]);

  const updateReportStatus = async (
    reportId: string,
    status: string,
    notes?: string,
  ) => {
    try {
      await api.patch(`/moderation/reports/${reportId}/status`, {
        status,
        notes,
      });
      fetchReports();
      fetchStats();
      toast.success("Report status updated");
    } catch (error) {
      console.error("Failed to update report", error);
      toast.error(errorMessage(error, "Failed to update report status"));
    }
  };

  const banUser = async (userId: string, reason: string) => {
    if (!confirm("Are you sure you want to ban this user?")) return;

    try {
      await api.post("/moderation/bans", {
        userId,
        reason,
      });
      toast.success("User banned successfully");
      fetchStats();
    } catch (error) {
      toast.error(errorMessage(error, "Failed to ban user"));
    }
  };

  if (!user?.isAdmin && !user?.isModerator) {
    return (
      <div className="p-6 text-center">
        <p className="text-text-secondary">
          Access denied. Moderator privileges required.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-2 mb-6">
        <Shield className="text-primary" size={24} />
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
      </div>

      {/* Statistics */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-surface text-text-primary rounded-xl p-4 border border-border"
          >
            <div className="flex items-center gap-2 mb-2">
              <Clock className="text-info" size={20} />
              <span className="text-sm text-text-secondary">
                Pending Reports
              </span>
            </div>
            <p className="text-2xl font-bold">{stats.pendingReports}</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-surface text-text-primary rounded-xl p-4 border border-border"
          >
            <div className="flex items-center gap-2 mb-2">
              <Ban className="text-error" size={20} />
              <span className="text-sm text-text-secondary">
                Active Bans
              </span>
            </div>
            <p className="text-2xl font-bold">{stats.activeBans}</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-surface text-text-primary rounded-xl p-4 border border-border"
          >
            <div className="flex items-center gap-2 mb-2">
              <MessageSquare className="text-warning" size={20} />
              <span className="text-sm text-text-secondary">
                Active Mutes
              </span>
            </div>
            <p className="text-2xl font-bold">{stats.activeMutes}</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-surface text-text-primary rounded-xl p-4 border border-border"
          >
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="text-success" size={20} />
              <span className="text-sm text-text-secondary">
                Reports (24h)
              </span>
            </div>
            <p className="text-2xl font-bold">{stats.reportsLast24h}</p>
          </motion.div>
        </div>
      )}

      {/* Reports List */}
      <div className="bg-surface text-text-primary rounded-xl border border-border">
        <div className="p-4 border-b border-border flex items-center justify-between">
          <h2 className="text-lg font-semibold">Reports</h2>
          <Select
            aria-label="Filter reports by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="pending">Pending</option>
            <option value="reviewing">Reviewing</option>
            <option value="resolved">Resolved</option>
            <option value="dismissed">Dismissed</option>
          </Select>
        </div>

        {loading ? (
          <div className="p-6 text-center text-text-secondary">Loading...</div>
        ) : reports.length === 0 ? (
          <div className="p-6 text-center text-text-secondary">No reports found</div>
        ) : (
          <div className="divide-y divide-border">
            {reports.map((report) => (
              <motion.div
                key={report._id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-4 hover:bg-surface-hover"
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-semibold">
                      Reported: {report.reportedUser.username}
                    </p>
                    <p className="text-sm text-text-secondary">
                      By: {report.reportedBy.username} • Type: {report.type}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-1 rounded text-xs ${
                      report.status === "pending"
                        ? "bg-surface-active text-warning"
                        : report.status === "resolved"
                          ? "bg-surface-active text-success"
                          : "bg-surface-variant text-text-secondary"
                    }`}
                  >
                    {report.status}
                  </span>
                </div>
                <p className="text-sm mb-3">{report.reason}</p>
                <div className="flex gap-2">
                  {report.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateReportStatus(report._id, "reviewing")
                        }
                      >
                        Review
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-success border-success"
                        onClick={() =>
                          updateReportStatus(report._id, "resolved")
                        }
                      >
                        Resolve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-error border-error"
                        onClick={() => {
                          const id =
                            typeof report.reportedUser === "string"
                              ? report.reportedUser
                              : report.reportedUser._id;
                          if (id)
                            banUser(id, `Banned due to report: ${report.type}`);
                        }}
                      >
                        Ban User
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          updateReportStatus(report._id, "dismissed")
                        }
                      >
                        Dismiss
                      </Button>
                    </>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
