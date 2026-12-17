import { useCallback, useEffect, useState } from "react";
import { useAuthStore } from "../../store/useAuthStore";
import api, { errorMessage } from "../../lib/api";
import { Button } from "../../components/ui/Button";
import { Select } from "../../components/ui/Select";
import { motion } from "framer-motion";
import { Ban, MessageSquare, Shield, TrendingUp, Clock } from "lucide-react";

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
    } catch (error) {
      console.error("Failed to update report", error);
      alert("Failed to update report status");
    }
  };

  const banUser = async (userId: string, reason: string) => {
    if (!confirm("Are you sure you want to ban this user?")) return;

    try {
      await api.post("/moderation/bans", {
        userId,
        reason,
      });
      alert("User banned successfully");
      fetchStats();
    } catch (error) {
      alert(errorMessage(error, "Failed to ban user"));
    }
  };

  if (!user?.isAdmin && !user?.isModerator) {
    return (
      <div className="p-6 text-center">
        <p className="text-gray-500">
          Access denied. Moderator privileges required.
        </p>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-2 mb-6">
        <Shield className="text-blue-600" size={24} />
        <h1 className="text-2xl font-bold">Admin Dashboard</h1>
      </div>

      {/* Statistics */}
      {stats && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-gray-200 dark:border-slate-700"
          >
            <div className="flex items-center gap-2 mb-2">
              <Clock className="text-blue-500" size={20} />
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Pending Reports
              </span>
            </div>
            <p className="text-2xl font-bold">{stats.pendingReports}</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-gray-200 dark:border-slate-700"
          >
            <div className="flex items-center gap-2 mb-2">
              <Ban className="text-red-500" size={20} />
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Active Bans
              </span>
            </div>
            <p className="text-2xl font-bold">{stats.activeBans}</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-gray-200 dark:border-slate-700"
          >
            <div className="flex items-center gap-2 mb-2">
              <MessageSquare className="text-yellow-500" size={20} />
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Active Mutes
              </span>
            </div>
            <p className="text-2xl font-bold">{stats.activeMutes}</p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-white dark:bg-slate-800 rounded-xl p-4 border border-gray-200 dark:border-slate-700"
          >
            <div className="flex items-center gap-2 mb-2">
              <TrendingUp className="text-green-500" size={20} />
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Reports (24h)
              </span>
            </div>
            <p className="text-2xl font-bold">{stats.reportsLast24h}</p>
          </motion.div>
        </div>
      )}

      {/* Reports List */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700">
        <div className="p-4 border-b border-gray-200 dark:border-slate-700 flex items-center justify-between">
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
          <div className="p-6 text-center text-gray-500">Loading...</div>
        ) : reports.length === 0 ? (
          <div className="p-6 text-center text-gray-500">No reports found</div>
        ) : (
          <div className="divide-y divide-gray-200 dark:divide-slate-700">
            {reports.map((report) => (
              <motion.div
                key={report._id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="p-4 hover:bg-gray-50 dark:hover:bg-slate-700/50"
              >
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-semibold">
                      Reported: {report.reportedUser.username}
                    </p>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      By: {report.reportedBy.username} • Type: {report.type}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-1 rounded text-xs ${
                      report.status === "pending"
                        ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/20 dark:text-yellow-400"
                        : report.status === "resolved"
                          ? "bg-green-100 text-green-800 dark:bg-green-900/20 dark:text-green-400"
                          : "bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300"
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
                        className="text-green-600 border-green-600"
                        onClick={() =>
                          updateReportStatus(report._id, "resolved")
                        }
                      >
                        Resolve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-red-600 border-red-600"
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
