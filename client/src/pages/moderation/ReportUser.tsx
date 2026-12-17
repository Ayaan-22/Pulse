import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { Button } from "../../components/ui/Button";
import { Select } from "../../components/ui/Select";
import api, { errorMessage } from "../../lib/api";
import { motion } from "framer-motion";
import { X, AlertTriangle } from "lucide-react";

const reportSchema = z.object({
  type: z.enum([
    "spam",
    "harassment",
    "inappropriate_content",
    "fake_account",
    "impersonation",
    "other",
  ]),
  reason: z.string().min(10, "Reason must be at least 10 characters").max(1000),
});

type ReportForm = z.infer<typeof reportSchema>;

interface ReportUserProps {
  userId: string;
  username: string;
  messageId?: string;
  conversationId?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function ReportUser({
  userId,
  username,
  messageId,
  conversationId,
  onClose,
  onSuccess,
}: ReportUserProps) {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ReportForm>({
    resolver: zodResolver(reportSchema),
  });

  const onSubmit = async (data: ReportForm) => {
    try {
      await api.post("/moderation/reports", {
        reportedUser: userId,
        type: data.type,
        reason: data.reason,
        messageId,
        conversationId,
      });
      setSuccess(true);
      setTimeout(() => {
        onClose();
        onSuccess?.();
      }, 2000);
    } catch (err) {
      setError(errorMessage(err, "Failed to submit report"));
    }
  };

  if (success) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-md w-full"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="text-center">
            <div className="w-16 h-16 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle
                className="text-green-600 dark:text-green-400"
                size={32}
              />
            </div>
            <h3 className="text-xl font-bold mb-2">Report Submitted</h3>
            <p className="text-gray-600 dark:text-gray-400">
              Thank you for your report. We'll review it shortly.
            </p>
          </div>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="bg-white dark:bg-slate-900 rounded-2xl p-6 max-w-md w-full"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold">Report User</h2>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-8 w-8"
          >
            <X size={18} />
          </Button>
        </div>

        <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
          Reporting: <span className="font-semibold">{username}</span>
        </p>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-500 p-3 rounded-lg mb-4 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label
              htmlFor="report-type"
              className="block text-sm font-medium mb-2"
            >
              Report Type
            </label>
            <Select id="report-type" {...register("type")} className="w-full">
              <option value="spam">Spam</option>
              <option value="harassment">Harassment</option>
              <option value="inappropriate_content">
                Inappropriate Content
              </option>
              <option value="fake_account">Fake Account</option>
              <option value="impersonation">Impersonation</option>
              <option value="other">Other</option>
            </Select>
            {errors.type && (
              <p className="text-red-500 text-xs mt-1">{errors.type.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Reason</label>
            <textarea
              {...register("reason")}
              rows={4}
              className="w-full bg-gray-100 dark:bg-slate-800 border-none rounded-lg px-4 py-2 text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none"
              placeholder="Please provide details about why you're reporting this user..."
            />
            {errors.reason && (
              <p className="text-red-500 text-xs mt-1">
                {errors.reason.message}
              </p>
            )}
          </div>

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              onClick={onClose}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="flex-1 bg-red-600 hover:bg-red-700"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Submitting..." : "Submit Report"}
            </Button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
