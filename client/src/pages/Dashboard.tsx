import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FolderOpen, BarChart, Clock, Folder, Download, Shield, Sun, Moon, Palette, Music, Note } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { formatDuration } from '@/lib/utils';

interface ClipStats {
  totalVideos: number;
  totalClips: number;
  totalTimeSaved: number;
  storageUsed: string;
}

interface RecentJob {
  id: string;
  videoName: string;
  duration: number;
  clipCount: number;
  status: 'complete' | 'processing' | 'error';
  createdAt: string;
  outputFolder: string;
}

const Dashboard: React.FC = () => {
  const { toast } = useToast();
  const [stats, setStats] = useState<ClipStats>({
    totalVideos: 0,
    totalClips: 0,
    totalTimeSaved: 0,
    storageUsed: '0 MB'
  });
  const [recentJobs, setRecentJobs] = useState<RecentJob[]>([]);
  const [isPremium, setIsPremium] = useState(true);

  // Mock data - in production, fetch from API
  useEffect(() => {
    const mockStats: ClipStats = {
      totalVideos: 24,
      totalClips: 342,
      totalTimeSaved: 18420, // 5 hours 8 minutes in seconds
      storageUsed: '2.4 GB'
    };

    const mockJobs: RecentJob[] = [
      {
        id: 'job-1',
        videoName: 'Conference Call 2026-01-15.mp4',
        duration: 3600,
        clipCount: 12,
        status: 'complete',
        createdAt: '2026-12-10',
        outputFolder: 'storage/output/Conference Call 2026-01-15__5min__2026-12-10/'
      },
      {
        id: 'job-2',
        videoName: 'YouTube Recording.mp4',
        duration: 7200,
        clipCount: 24,
        status: 'processing',
        createdAt: '2026-12-12',
        outputFolder: 'storage/output/YouTube Recording__2min__2026-12-12/'
      },
      {
        id: 'job-3',
        videoName: 'Webinar Recording.mp4',
        duration: 5400,
        clipCount: 18,
        status: 'complete',
        createdAt: '2026-12-14',
        outputFolder: 'storage/output/Webinar Recording__3min__2026-12-14/'
      },
      {
        id: 'job-4',
        videoName: 'Meeting Recording.mp4',
        duration: 2700,
        clipCount: 9,
        status: 'error',
        createdAt: '2026-12-11',
        outputFolder: 'storage/output/Meeting Recording__3min__2026-12-11/'
      },
      {
        id: 'job-5',
        videoName: 'Project Demo.mp4',
        duration: 1800,
        clipCount: 6,
        status: 'complete',
        createdAt: '2026-12-15',
        outputFolder: 'storage/output/Project Demo__2min__2026-12-15/'
      }
    ];

    setStats(mockStats);
    setRecentJobs(mockJobs);
  }, []);

  const handleDeleteJob = (jobId: string) => {
    toast({
      title: 'Job deleted',
      description: 'The job has been removed from your library.',
    });
  };

  return (
    <section className="space-y-6">
      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div
          className="rounded-2xl bg-[var(--color-paper-2)] p-6 border border-[var(--color-rule)]"
          animate={{
            transition: { duration: 0.3 }
          }}
        >
          <div className="flex items-start gap-3">
            <Folder className="w-6 h-6 text-[var(--color-muted)] mt-1" />
            <div>
              <p className="text-sm text-muted-foreground">Videos Processed</p>
              <p className="text-2xl font-bold text-[var(--color-accent)]">{stats.totalVideos}</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          className="rounded-2xl bg-[var(--color-paper-2)] p-6 border border-[var(--color-rule)]"
          animate={{
            transition: { duration: 0.3, delay: 0.1 }
          }}
        >
          <div className="flex items-start gap-3">
            <Zap className="w-6 h-6 text-[var(--color-muted)] mt-1" />
            <div>
              <p className="text-sm text-muted-foreground">Total Clips</p>
              <p className="text-2xl font-bold text-[var(--color-accent)]">{stats.totalClips}</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          className="rounded-2xl bg-[var(--color-paper-2)] p-6 border border-[var(--color-rule)]"
          animate={{
            transition: { duration: 0.3, delay: 0.2 }
          }}
        >
          <div className="flex items-start gap-3">
            <Clock className="w-6 h-6 text-[var(--color-muted)] mt-1" />
            <div>
              <p className="text-sm text-muted-foreground">Time Saved</p>
              <p className="text-2xl font-bold text-[var(--color-accent)]">{formatDuration(stats.totalTimeSaved)}</p>
            </div>
          </div>
        </motion.div>

        <motion.div
          className="rounded-2xl bg-[var(--color-paper-2)] p-6 border border-[var(--color-rule)]"
          animate={{
            transition: { duration: 0.3, delay: 0.3 }
          }}
        >
          <div className="flex items-start gap-3">
            <Archive className="w-6 h-6 text-[var(--color-muted)] mt-1" />
            <div>
              <p className="text-sm text-muted-foreground">Storage Used</p>
              <p className="text-2xl font-bold text-[var(--color-accent)]">{stats.storageUsed}</p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Recent Jobs */}
      <motion.div
        className="rounded-2xl bg-[var(--color-paper-2)] p-6 border border-[var(--color-rule)]"
        animate={{ transition: { duration: 0.3 } }}
      >
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Folder className="w-4 h-4" /> Recent Jobs
        </h2>

        {recentJobs.length === 0 ? (
          <div className="text-muted-foreground py-8 text-center">
            <Pencil className="w-6 h-6 mx-auto mb-2 opacity-50" />
            <p>No jobs yet. Start by splitting a video on the "New Split" page.</p>
          </div>
        ) : (
          <div className="space-y-3 max-h-80 overflow-y-auto">
            {recentJobs.map((job) => (
              <motion.div
                key={job.id}
                className="flex items-center gap-3 px-3 py-2 rounded hover:bg-muted/20 transition-colors cursor-pointer"
                onClick={() => navigate(`/history/${job.id}`)}
              >
                <div className="w-10 h-10 rounded bg-[var(--color-paper-3)] flex items-center justify-center flex-shrink-0">
                  <video
                    width="60"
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
                    {job.videoName.length > 40 ? job.videoName.slice(0, 40) + '...' : job.videoName}
                  </p>
                  <p className="text-xs text-muted-foreground line-clamp-1">
                    {job.clipCount} clips • {formatDuration(job.duration)}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {job.status === 'complete' ? (
                    <CheckCircle className="w-3 h-3 text-success" />
                  ) : job.status === 'processing' ? (
                    <Zap className="w-3 h-3 text-accent" />
                  ) : (
                    <XCircle className="w-3 h-3 text-error" />
                  )}
                  {new Date(job.createdAt).toLocaleDateString()}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </motion.div>
    </section>
  );
};

export default Dashboard;