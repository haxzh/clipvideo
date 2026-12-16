import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Zap, Clock, Pause, Play, Trash, Download, Folder, Settings, Shield, Info, Loader2, Circle, Check } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { formatDuration, formatBytes } from '@/lib/utils';

interface JobItem {
  id: string;
  videoName: string;
  duration: number;
  status: 'queued' | 'processing' | 'paused' | 'complete' | 'error';
  percent: number;
  completed: number;
  total: number;
  message: string;
  error?: string;
  outputFolder?: string;
  createdAt: string;
}

const Queue: React.FC = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  [jobs, setJobs] = useState<JobItem[]>([]);

  // Fetch jobs from API
  useEffect(() => {
    fetchJobs();
    const interval = setInterval(fetchJobs, 3000); // Poll every 3 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchJobs = async () => {
    try {
      const res = await fetch('/api/jobs');
      const data = await res.json();
      setJobs(data);
    } catch (error) {
      console.error('Failed to fetch jobs:', error);
    }
  };

  const handleRetry = async (jobId: string) => {
    try {
      await fetch(`/api/jobs/${jobId}/retry`, { method: 'POST' });
      toast({
        title: 'Job restarted',
        description: 'The job has been restarted in the queue.',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to restart job.',
        variant: 'destructive',
      });
    }
  };

  const handleCancel = async (jobId: string) => {
    try {
      await fetch(`/api/jobs/${jobId}`, { method: 'DELETE' });
      toast({
        title: 'Job cancelled',
        description: 'The job has been cancelled.',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to cancel job.',
        variant: 'destructive',
      });
    }
  };

  const handleDelete = async (jobId: string) => {
    if (window.confirm('Are you sure you want to delete this job and all its clips?')) {
      try {
        await fetch(`/api/jobs/${jobId}`, { method: 'DELETE' });
        toast({
          title: 'Job deleted',
          description: 'The job and its clips have been deleted.',
        });
      } catch (error) {
        toast({
          title: 'Error',
          description: 'Failed to delete job.',
          variant: 'destructive',
        });
      }
    }
  };

  return (
    <section className="space-y-6">
      <h2 className="text-lg font-semibold flex items-center gap-2">
        <Zap className="w-4 h-4" /> Job Queue
      </h2>

      {jobs.length === 0 ? (
        <div className="min-h-[400px] flex flex-col items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="w-12 h-12 mb-4 opacity-50" />
          <p>No active jobs. Go to "New Split" to create a new job.</p>
        </div>
      ) : (
        <div className="rounded-2xl bg-[var(--color-paper-2)] p-6 border border-[var(--color-rule)] max-h-96 overflow-y-auto">
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm text-muted-foreground">Active: {jobs.filter(j => j.status === 'processing').length}</span>
            <span className="text-sm text-muted-foreground">Waiting: {jobs.filter(j => j.status === 'queued').length}</span>
          </div>

          <div className="space-y-3">
            {jobs.map((job) => (
              <motion.div
                key={job.id}
                className="rounded-xl bg-[var(--color-paper-3)] p-4 flex items-start gap-3 border border-[var(--color-rule)]"
                style={{
                  transition: 'all 0.2s ease',
                }}
              >
                <div className="w-12 h-8 rounded bg-[var(--color-paper)] flex items-center justify-center flex-shrink-0">
                  <video
                    width="80"
                    height="40"
                    className="object-cover rounded"
                    style={{ objectFit: 'cover' }}
                  >
                    <source
                      src={`/placeholder-video-${Math.floor(Math.random() * 5 + 1)}.mp4`}
                      type="video/mp4"
                    />
                  </video>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate line-clamp-1">
                    {job.videoName.length > 30 ? job.videoName.slice(0, 30) + '...' : job.videoName}
                  </p>
                  <p className="text-xs text-muted-foreground line-clamp-1">
                    {job.completed} of {job.total} clips • {formatDuration(job.duration)}
                  </p>
                </div>
                <div className="flex-1 min-w-0 flex flex-col gap-2">
                  <div className="w-full h-2 rounded bg-[var(--color-rule-2)] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[var(--color-accent)] transition-width"
                      style={{ width: `${job.percent}%` }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">{job.percent}%</p>
                </div>

                {/* Status badges */}
                <div className="flex gap-2">
                  {job.status === 'processing' && (
                    <button
                      onClick={() => handleRetry(job.id)}
                      className="rounded-md px-2 py-1 text-xs text-[var(--color-accent)] bg-[var(--color-accent)/10] hover:bg-[var(--color-accent)/20] transition-colors"
                      disabled={job.percent >= 100}
                      aria-label="Retry job"
                    >
                      Retry
                    </button>
                  )}
                  {job.status === 'queued' && (
                    <button
                      onClick={() => handleRetry(job.id)}
                      className="rounded-md px-2 py-1 text-xs text-[var(--color-accent)] bg-[var(--color-accent)/10] hover:bg-[var(--color-accent)/20] transition-colors"
                      aria-label="Start job"
                    >
                      Start
                    </button>
                  )}
                  {job.status === 'complete' && (
                    <button
                      onClick={() => navigate(`/history/${job.id}`)}
                      className="rounded-md px-2 py-1 text-xs text-[var(--color-success)] bg-[var(--color-success)/10] hover:bg-[var(--color-success)/20] transition-colors"
                      aria-label="View job details"
                    >
                      View
                    </button>
                  )}
                  {job.status === 'error' && (
                    <button
                      onClick={() => handleRetry(job.id)}
                      className="rounded-md px-2 py-1 text-xs text-[var(--color-error)] bg-[var(--color-error)/10] hover:bg-[var(--color-error)/20] transition-colors"
                      aria-label="Retry failed job"
                    >
                      Retry
                    </button>
                  )}
                  {job.status !== 'processing' && (
                    <button
                      onClick={() => handleCancel(job.id)}
                      className="rounded-md px-2 py-1 text-xs text-[var(--color-error)] bg-[var(--color-error)/10] hover:bg-[var(--color-error)/20] transition-colors"
                      aria-label="Cancel job"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export default Queue;