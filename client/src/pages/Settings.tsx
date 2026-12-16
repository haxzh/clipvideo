import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sun, Moon, Palette, Color, Shield, Settings, Folder, Download, Upload, Music, Note, Layer, Box, Check, XCircle, Clock, Calendar, ArrowUpDown, ArrowLeftRight, Zap, InfoCircle, Trash } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useNavigate } from 'react-router-dom';

const Settings: React.FC = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  [settings, setSettings] = useState({
    defaultOutputFolder: '' as string,
    defaultMode: 'fixed-duration' as string,
    defaultDuration: 2 as number,
    defaultEngine: 'fast' as 'fast' | 'accurate' | 'smart',
    defaultContainer: 'mp4' as 'mp4' | 'mkv' | 'mov' | 'webm',
    defaultCodec: 'copy' as 'copy' | 'H.264' | 'H.265' | 'VP9' | 'AV1',
    defaultResolution: 'original' as 'original' | '4K' | '1440p' | '1080p' | '720p' | '480p' | '360p',
    defaultFramerate: 'original' as 'original' | '24' | '25' | '30' | '50' | '60',
    defaultAudio: 'keep' as 'keep' | 'AAC' | 'MP3' | 'remove',
    defaultCrf: 20 as number,
    defaultPreset: 'ultrafast' as 'ultrafast' | 'veryfast' | 'fast' | 'medium' | 'slow',
    defaultSpeed: 1 as number,
    hwAcceleration: 'auto' as 'auto' | 'on' | 'off',
    maxConcurrentJobs: 4 as number,
    tempFolder: '' as string,
    tempCleanDays: 30 as number,
    maxUploadSize: 10 as number,
    theme: 'dark' as 'dark' | 'light' | 'system',
    language: 'en' as 'en' | 'hi',
    notifications: true as boolean,
    sound: false as boolean,
    keepOriginal: true as boolean,
  });
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Load saved settings from API
  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings');
      const data = await res.json();
      setSettings(data);
    } catch (error) {
      console.error('Failed to fetch settings:', error);
    }
  };

  const handleSave = async () => {
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      toast({
        title: 'Settings saved',
        description: 'Your preferences have been saved successfully.',
      });
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to save settings.',
        variant: 'destructive',
      });
    }
  };

  const handleReset = () => {
    if (window.confirm('Reset all settings to defaults?')) {
      setSettings({
        defaultOutputFolder: '',
        defaultMode: 'fixed-duration',
        defaultDuration: 2,
        defaultEngine: 'fast',
        defaultContainer: 'mp4',
        defaultCodec: 'copy',
        defaultResolution: 'original',
        defaultFramerate: 'original',
        defaultAudio: 'keep',
        defaultCrf: 20,
        defaultPreset: 'ultrafast',
        defaultSpeed: 1,
        hwAcceleration: 'auto',
        maxConcurrentJobs: 4,
        tempFolder: '',
        tempCleanDays: 30,
        maxUploadSize: 10,
        theme: 'dark',
        language: 'en',
        notifications: true,
        sound: false,
        keepOriginal: true,
      });
      toast({
        title: 'Settings reset',
        description: 'All settings have been reset to defaults.',
      });
    }
  };

  return (
    <section className="space-y-6">
      <h2 className="text-lg font-semibold flex items-center gap-2">
        <Settings className="w-4 h-4" /> Settings
      </h2>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* General Settings */}
        <motion.div
          className="rounded-2xl bg-[var(--color-paper-2)] p-6 border border-[var(--color-rule)]"
          animate={{ transition: { duration: 0.3 } }}
        >
          <h3 className="font-medium mb-4">General</h3>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <div>
              <label className="block text-sm text-muted-foreground mb-1">Default Output Folder</label>
              <input
                type="text"
                value={settings.defaultOutputFolder || 'Not set'}
                onChange={(e) => setSettings({ ...settings, defaultOutputFolder: e.target.value })}
                className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline cursor-pointer"
                readonly
                aria-label="Output folder path"
              />
              <button
                onClick={() => /* Open folder picker */}
                className="mt-2 text-[var(--color-accent)] text-sm hover:underline"
                aria-label="Select output folder"
              >
                Browse
              </button>
            </div>

            <div>
              <label className="block text-sm text-muted-foreground mb-1">Default Split Mode</label>
              <select
                value={settings.defaultMode}
                onChange={(e) => setSettings({ ...settings, defaultMode: e.target.value })}
                className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
                aria-label="Default split mode"
              >
                <option value="fixed-duration">Fixed Duration</option>
                <option value="equal-parts">Equal Parts</option>
                <option value="custom-durations">Custom Durations</option>
                <option value="timestamp-list">Timestamp List</option>
                <option value="visual-editor">Visual Range Editor</option>
                <option value="by-file-size">By File Size</option>
                <option value="scene-detection">Scene Detection</option>
                <option value="silence-detection">Silence Detection</option>
                <option value="chapter-based">Chapter-based</option>
                <option value="social-media">Social Media Presets</option>
                <option value="extract-clip">Extract Single Clip</option>
              </select>
            </div>
          </div>

          {/* Default Duration */}
          <div>
            <label className="block text-sm text-muted-foreground mb-1">Default Duration (minutes)</label>
            <input
              type="number"
              min="0.1"
              max="1440"
              value={settings.defaultDuration}
              onChange={(e) => setSettings({ ...settings, defaultDuration: Number(e.target.value) })}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
              aria-label="Default duration"
            />
          </div>

          {/* Default Engine */}
          <div>
            <label className="block text-sm text-muted-foreground mb-1">Default Engine</label>
            <select
              value={settings.defaultEngine}
              onChange={(e) => setSettings({ ...settings, defaultEngine: e.target.value })}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
              aria-label="Default engine"
            >
              <option value="fast">Fast (stream copy)</option>
              <option value="accurate">Accurate (re-encode)</option>
              <option value="smart">Smart (hybrid)</option>
            </select>
          </div>

          {/* Keep original */}
          <div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.keepOriginal}
                onChange={(e) => setSettings({ ...settings, keepOriginal: e.target.checked })}
                className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer"
                aria-label="Keep original file after split"
              />
              <span className="text-sm">Keep original video after splitting</span>
            </label>
          </div>
        </motion.div>

        {/* Output & Encoding */}
        <motion.div
          className="rounded-2xl bg-[var(--color-paper-2)] p-6 border border-[var(--color-rule)]"
          animate={{ transition: { duration: 0.3 } }}
        >
          <h3 className="font-medium mb-4">Output & Encoding</h3>

          {/* Container */}
          <div>
            <label className="block text-sm text-muted-foreground mb-2">Container</label>
            <div className="grid grid-cols-4 gap-2">
              <label className="flex flex-col items-start gap-1">
                <input type="radio" name="setting-container" value="mp4" checked={settings.defaultContainer === 'mp4'} onChange={(e) => setSettings({ ...settings, defaultContainer: 'mp4' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" /> MP4
              </label>
              <label className="flex flex-col items-start gap-1">
                <input type="radio" name="setting-container" value="mkv" checked={settings.defaultContainer === 'mkv'} onChange={(e) => setSettings({ ...settings, defaultContainer: 'mkv' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" /> MKV
              </label>
              <label className="flex flex-col items-start gap-1">
                <input type="radio" name="setting-container" value="mov" checked={settings.defaultContainer === 'mov'} onChange={(e) => setSettings({ ...settings, defaultContainer: 'mov' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" /> MOV
              </label>
              <label className="flex flex-col items-start gap-1">
                <input type="radio" name="setting-container" value="webm" checked={settings.defaultContainer === 'webm'} onChange={(e) => setSettings({ ...settings, defaultContainer: 'webm' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" /> WebM
              </label>
            </div>
          </div>

          {/* Video Codec */}
          <div>
            <label className="block text-sm text-muted-foreground mb-2">Video Codec</label>
            <div className="grid grid-cols-4 gap-2">
              <label className="flex flex-col items-start gap-1">
                <input type="radio" name="setting-codec" value="copy" checked={settings.defaultCodec === 'copy'} onChange={(e) => setSettings({ ...settings, defaultCodec: 'copy' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" /> Copy
              </label>
              <label className="flex flex-col items-start gap-1">
                <input type="radio" name="setting-codec" value="H.264" checked={settings.defaultCodec === 'H.264'} onChange={(e) => setSettings({ ...settings, defaultCodec: 'H.264' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" /> H.264
              </label>
              <label className="flex flex-col items-start gap-1">
                <input type="radio" name="setting-codec" value="H.265" checked={settings.defaultCodec === 'H.265'} onChange={(e) => setSettings({ ...settings, defaultCodec: 'H.265' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" /> H.265/HEVC
              </label>
              <label className="flex flex-col items-start gap-1">
                <input type="radio" name="setting-codec" value="VP9" checked={settings.defaultCodec === 'VP9'} onChange={(e) => setSettings({ ...settings, defaultCodec: 'VP9' })} className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer text-xs" /> VP9
              </label>
            </div>
          </div>

          {/* Resolution */}
          <div>
            <label className="block text-sm text-muted-foreground mb-2">Resolution</label>
            <select
              value={settings.defaultResolution}
              onChange={(e) => setSettings({ ...settings, defaultResolution: e.target.value })}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
              aria-label="Resolution"
            >
              <option value="original">Original</option>
              <option value="4K">4K (2160p)</option>
              <option value="1440p">1440p</option>
              <option value="1080p">1080p</option>
              <option value="720p">720p</option>
              <option value="480p">480p</option>
              <option value="360p">360p</option>
            </select>
          </div>

          {/* Frame Rate */}
          <div>
            <label className="block text-sm text-muted-foreground mb-2">Frame Rate</label>
            <select
              value={settings.defaultFramerate}
              onChange={(e) => setSettings({ ...settings, defaultFramerate: e.target.value })}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
              aria-label="Frame rate"
            >
              <option value="original">Original</option>
              <option value="24">24 fps</option>
              <option value="25">25 fps</option>
              <option value="30">30 fps</option>
              <option value="50">50 fps</option>
              <option value="60">60 fps</option>
            </select>
          </div>

          {/* Audio */}
          <div>
            <label className="block text-sm text-muted-foreground mb-2">Audio</label>
            <select
              value={settings.defaultAudio}
              onChange={(e) => setSettings({ ...settings, defaultAudio: e.target.value })}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
              aria-label="Audio"
            >
              <option value="keep">Keep original</option>
              <option value="AAC">AAC</option>
              <option value="MP3">MP3</option>
              <option value="remove">Remove audio</option>
            </select>
          </div>

          {/* CRF */}
          <div>
            <label className="block text-sm text-muted-foreground mb-2">CRF (Quality)</label>
            <input
              type="range"
              min="1"
              max="51"
              value={settings.defaultCrf}
              onChange={(e) => setSettings({ ...settings, defaultCrf: Number(e.target.value) })}
              className="w-24 appearance-none rounded-full h-2 bg-[var(--color-paper-3)] cursor-pointer"
              aria-label="CRF quality setting"
            />
            <span className="text-xs">Lower = better quality (default: 20)</span>
          </div>

          {/* Preset */}
          <div>
            <label className="block text-sm text-muted-foreground mb-2">Encoding Preset</label>
            <select
              value={settings.defaultPreset}
              onChange={(e) => setSettings({ ...settings, defaultPreset: e.target.value })}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
              aria-label="Encoding preset"
            >
              <option value="ultrafast">Ultrafast</option>
              <option value="veryfast">Very Fast</option>
              <option value="fast">Fast</option>
              <option value="medium">Medium</option>
              <option value="slow">Slow</option>
            </select>
          </div>

          {/* Speed */}
          <div>
            <label className="block text-sm text-muted-foreground mb-2">Speed Multiplier</label>
            <input
              type="number"
              min="0.5"
              max="2"
              step="0.1"
              value={settings.defaultSpeed}
              onChange={(e) => setSettings({ ...settings, defaultSpeed: Number(e.target.value) })}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
              aria-label="Speed multiplier"
            />
          </div>

          {/* Hardware Acceleration */}
          <div>
            <label className="block text-sm text-muted-foreground mb-2">Hardware Acceleration</label>
            <select
              value={settings.hwAcceleration}
              onChange={(e) => setSettings({ ...settings, hwAcceleration: e.target.value })}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
              aria-label="Hardware acceleration"
            >
              <option value="auto">Auto (detect GPU/CPU)</option>
              <option value="on">On</option>
              <option value="off">Off</option>
            </select>
          </div>
        </motion.div>

        {/* Performance & Notifications */}
        <motion.div
          className="rounded-2xl bg-[var(--color-paper-2)] p-6 border border-[var(--color-rule)]"
          animate={{ transition: { duration: 0.3 } }}
        >
          <h3 className="font-medium mb-4">Performance</h3>

          {/* Max concurrent jobs */}
          <div>
            <label className="block text-sm text-muted-foreground mb-1">Max Concurrent Jobs</label>
            <input
              type="number"
              min="1"
              max="8"
              value={settings.maxConcurrentJobs}
              onChange={(e) => setSettings({ ...settings, maxConcurrentJobs: Number(e.target.value) })}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
              aria-label="Max concurrent jobs"
            />
            <p className="text-xs text-muted-foreground mt-1">1-8 jobs in parallel</p>
          </div>

          {/* Temp folder */}
          <div>
            <label className="block text-sm text-muted-foreground mb-1">Temp Folder</label>
            <input
              type="text"
              value={settings.tempFolder || 'Uses default'}
              onChange={(e) => setSettings({ ...settings, tempFolder: e.target.value })}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline cursor-pointer"
              readonly
              aria-label="Temp folder path"
            />
            <button
              onClick={() => /* Open temp folder picker */}
              className="mt-2 text-[var(--color-accent)] text-sm hover:underline"
              aria-label="Select temp folder"
            >
              Browse
            </button>
          </div>

          {/* Temp cleanup */}
          <div>
            <label className="block text-sm text-muted-foreground mb-1">Auto-Clean Temp Files Older Than</label>
            <input
              type="number"
              min="1"
              max="90"
              value={settings.tempCleanDays}
              onChange={(e) => setSettings({ ...settings, tempCleanDays: Number(e.target.value) })}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
              aria-label="Temp cleanup days"
            />
            <p className="text-xs text-muted-foreground mt-1">Days</p>
          </div>

          {/* Max upload size */}
          <div>
            <label className="block text-sm text-muted-foreground mb-1">Max Upload Size (GB)</label>
            <input
              type="number"
              min="1"
              max="50"
              value={settings.maxUploadSize}
              onChange={(e) => setSettings({ ...settings, maxUploadSize: Number(e.target.value) })}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
              aria-label="Max upload size"
            />
            <p className="text-xs text-muted-foreground mt-1">GB</p>
          </div>

          {/* Language */}
          <div>
            <label className="block text-sm text-muted-foreground mb-1">Language</label>
            <select
              value={settings.language}
              onChange={(e) => setSettings({ ...settings, language: e.target.value })}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
              aria-label="Language"
            >
              <option value="en">English</option>
              <option value="hi">Hinglish/Hindi</option>
            </select>
          </div>

          {/* Notifications */}
          <div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.notifications}
                onChange={(e) => setSettings({ ...settings, notifications: e.target.checked })}
                className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer"
                aria-label="Enable notifications"
              />
              <span className="text-sm">Enable notifications</span>
            </label>
          </div>

          {/* Sound */}
          <div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.sound}
                onChange={(e) => setSettings({ ...settings, sound: e.target.checked })}
                className="rounded border border-[var(--color-rule-2)] p-1 cursor-pointer"
                aria-label="Enable sound notifications"
              />
              <span className="text-sm">Sound notifications</span>
            </label>
          </div>
        </motion.div>
      </div>

      {/* Advanced settings */}
      <motion.div
        className="rounded-2xl bg-[var(--color-paper-2)] p-6 border border-[var(--color-rule)]"
        animate={{ transition: { duration: 0.3 } }}
      >
        <h3 className="font-medium mb-4">
          <Zap className="w-4 h-4 mr-2" /> Advanced
        </h3>

        <p className="text-sm text-muted-foreground mb-4">
          These settings affect how the application performs video processing.
        </p>

        <div className="grid grid-cols-2 gap-4">
          {/* FFmpeg threads */}
          <div>
            <label className="block text-sm text-muted-foreground mb-1">FFmpeg Threads</label>
            <input
              type="number"
              min="0"
              value={settings.maxConcurrentJobs}
              onChange={(e) => setSettings({ ...settings, maxConcurrentJobs: Number(e.target.value) })}
              className="w-full rounded border border-[var(--color-rule-2)] p-2 focus-outline"
              aria-label="FFmpeg threads"
            />
            <p className="text-xs text-muted-foreground mt-1">0 = auto-detect</p>
          </div>

          {/* Batch mode */}
          <div>
            <label className="block text-sm text-muted-foreground mb-1">Batch Mode</label>
            <p className="text-xs text-muted-foreground">
              Apply the same settings to multiple videos dropped at once.
            </p>
          </div>

          {/* Watch folder */}
          <div>
            <label className="block text-sm text-muted-foreground mb-1">Watch Folder</label>
            <p className="text-xs text-muted-foreground">
              Auto-split any video dropped into a chosen folder (optional).
            </p>
          </div>

          {/* Export/Import */}
          <div>
            <label className="block text-sm text-muted-foreground mb-1">Export/Import</label>
            <div className="space-y-3">
              <button
                onClick={() => /* Export settings */}
                className="w-full rounded bg-[var(--color-paper-3)] p-2 text-sm hover:bg-muted/50 transition-colors"
                aria-label="Export settings"
              >
                Export Settings as JSON
              </button>
              <input
                type="file"
                accept=".json"
                className="w-full rounded border border-[var(--color-rule-2)] p-2 mt-2 hidden"
                aria-label="Import settings"
              />
              <button
                onClick={() => /* Import settings */}
                className="w-full rounded bg-[var(--color-paper-3)] p-2 text-sm hover:bg-muted/50 transition-colors"
                aria-label="Import settings"
              >
                Import Settings from JSON
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Action buttons */}
      <div className="mt-8 pt-6 border-t">
        <button onClick={handleReset} className="rounded-md px-4 py-2 text-sm text-[var(--color-error)] bg-[var(--color-error)/10] hover:bg-[var(--color-error)/20] transition-colors">
          Reset All Settings
        </button>
        <button onClick={handleSave} className="rounded-md px-4 py-2 text-sm font-medium bg-[var(--color-accent)] text-[var(--color-accent-ink)] hover:bg-[var(--color-focus)] transition-colors">
          Save Settings
        </button>
      </div>
    </section>
  );
};

export default Settings;