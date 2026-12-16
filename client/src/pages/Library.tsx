import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { FolderOpen, Library, Play, Trash, Download, Check, Loader2, Search, Shield, Clock, Calendar, Grid, Eye } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';
import { formatDuration, formatBytes } from '@/lib/utils';

interface ClipRecord {
  id: string;
  filename: string;
  startTime: number;
  endTime: number;
  duration: number;
  size: number;
  outputPath: string;
}

interface JobHistory {
  id: string;
  videoName: string;
  duration: number;
  clipCount: number;
  status: 'complete' | 'error';
  createdAt: string;
  outputFolder: string;
  clips: ClipRecord[];
}

const Library: React.FC = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  [jobs, setJobs] = useState<JobHistory[]>([]);
  [searchTerm, setSearchTerm] = useState('');

  // Fetch jobs from API
  useEffect(() => {
    fetchJobs();
  }, []);

  const fetchJobs = async () => {
    try {
      const res = await fetch('/api/history');
      const data = await res.json();
      setJobs(data);
    } catch (error) {
      console.error('Failed to fetch history:', error);
    }
  };

  const handleDeleteJob = async (jobId: string) => {
    if (window.confirm('Are you sure you want to delete this job and all its clips?')) {
      try {
        await fetch(`/api/jobs/${jobId}`, { method: 'DELETE' });
        toast({
          title: 'Job deleted',
          description: 'The job and its clips have been deleted.',
        });
        fetchJobs();
      } catch (error) {
        toast({
          title: 'Error',
          description: 'Failed to delete job.',
          variant: 'destructive',
        });
      }
    }
  };

  const handleReRun = async (jobId: string) => {
    try {
      await fetch(`/api/jobs/${jobId}/retry`, { method: 'POST' });
      toast({
        title: 'Job restarted',
        description: 'The job has been restarted.',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to restart job.',
        variant: 'destructive',
      });
    }
  };

  const handleDownloadZip = (jobId: string) => {
    window.open(`/api/jobs/${jobId}/zip`, '_blank');
  };

  const handleOpenFolder = (jobId: string) => {
    window.open(`/api/jobs/${jobId}/open-folder`, '_blank');
  };

  // Filter jobs based on search
  const filteredJobs = jobs.filter((job) => {
    const searchLower = searchTerm.toLowerCase();
    return (
      job.videoName.toLowerCase().includes(searchLower) ||
      job.outputFolder.toLowerCase().includes(searchLower)
    );
  });

  return (
    <section className="space-y-6">
      <h2 className="text-lg font-semibold flex items-center gap-2">
        <FolderOpen className="w-4 h-4" /> Library & History
      </h2>

      {/* Search and filters */}
      <div className="rounded-2xl bg-[var(--color-paper-2)] p-4 border border-[var(--color-rule)] mb-6">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-muted-foreground mb-1">Search</label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
              placeholder="Search by video name or folder..."
              aria-label="Search jobs"
            />
          </div>
          <div>
            <label className="block text-sm text-muted-foreground mb-1">Filter by status</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
            >
              <option value="all">All jobs</option>
              <option value="complete">Complete</option>
              <option value="error">Error</option>
            </select>
          </div>
        </div>
      </div>

      {filteredJobs.length === 0 ? (
        <div className="min-h-[400px] flex flex-col items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="w-12 h-12 mb-4 opacity-50" />
          <p>No jobs found. Start by splitting a video on the "New Split" page.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 max-h-80 overflow-y-auto">
          {filteredJobs.map((job) => (
            <motion.div
              key={job.id}
              className="rounded-2xl bg-[var(--color-paper-2)] p-6 border border-[var(--color-rule)] hover:border-[var(--color-accent)] transition-colors cursor-pointer"
              onClick={() => navigate(`/history/${job.id}`)}
              style={{
                transition: 'all 0.2s ease',
              }}
            >
              {/* Video preview */}
              <div className="w-full h-40 rounded-xl mb-4">
                <video
                  width="100%"
                  height="100%"
                  className="object-cover"
                  style={{ objectFit: 'cover' }}
                  muted
                  autoPlay
                >
                  <source
                    src={`/placeholder-video-${Math.floor(Math.random() * 5 + 1)}.mp4`}
                    type="video/mp4"
                  />
                </video>
              </div>

              <div>
                <h3 className="font-medium truncate line-clamp-1">
                  {job.videoName.length > 30 ? job.videoName.slice(0, 30) + '...' : job.videoName}
                </h3>
                <p className="text-xs text-muted-foreground line-clamp-1">
                  {job.clipCount} clips • {formatDuration(job.duration)}
                </p>
                <p className="text-xs text-muted-foreground">
                  Created: {new Date(job.createdAt).toLocaleDateString()}
                </p>
              </div>

              <div className="mt-3 pt-3 border-t">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Calendar className="w-3 h-3" /> {new Date(job.createdAt).toLocaleDateString()}
                </div>

                {/* Action buttons */}
                <div className="mt-2 flex gap-2">
                  {job.status === 'complete' ? (
                    <>
                      <button
                        onClick={() => handleDownloadZip(job.id)}
                        className="flex-1 rounded-md px-3 py-2 text-sm text-[var(--color-accent)] bg-[var(--color-accent)/10] hover:bg-[var(--color-accent)/20] transition-colors"
                        aria-label="Download as ZIP"
                      >
                        <Download className="w-3 h-3 mr-1" /> ZIP
                      </button>
                      <button
                        onClick={() => handleOpenFolder(job.id)}
                        className="flex-1 rounded-md px-3 py-2 text-sm text-[var(--color-success)] bg-[var(--color-success)/10] hover:bg-[var(--color-success)/20] transition-colors"
                        aria-label="Open folder"
                      >
                        <Folder className="w-3 h-3 mr-1" /> Folder
                      </button>
                      <button
                        onClick={() => handleReRun(job.id)}
                        className="flex-1 rounded-md px-3 py-2 text-sm text-[var(--color-accent)] bg-[var(--color-accent)/10] hover:bg-[var(--color-accent)/20] transition-colors"
                        aria-label="Re-run job"
                      >
                        <Redo className="w-3 h-3 mr-1" /> Re-run
                      </button>
                    </>
                  ) : (
                    <span className="text-xs text-muted-foreground">Not ready</span>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      )}
    </section>
  });
};

export default Library;