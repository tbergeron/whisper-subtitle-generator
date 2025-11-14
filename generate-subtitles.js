#!/usr/bin/env node

import { spawn, execSync } from 'child_process';
import { existsSync, writeFileSync, unlinkSync } from 'fs';
import { resolve, dirname, join } from 'path';
import { fileURLToPath } from 'url';
import os from 'os';
import { randomBytes } from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Track active child processes for cleanup
const activeProcesses = new Set();
let tempScriptPath = null;

// Colors for terminal output
const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  red: '\x1b[31m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

function log(message, color = 'reset') {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

function cleanup() {
  log('\n\n→ Cleaning up...', 'yellow');
  
  // Kill all active child processes
  for (const proc of activeProcesses) {
    if (proc && !proc.killed) {
      log(`  Killing process ${proc.pid}...`, 'yellow');
      try {
        proc.kill('SIGTERM');
        // Force kill if still alive after 1 second
        setTimeout(() => {
          if (!proc.killed) {
            proc.kill('SIGKILL');
          }
        }, 1000);
      } catch (err) {
        // Process might already be dead
      }
    }
  }
  activeProcesses.clear();
  
  // Clean up temporary script file
  if (tempScriptPath && existsSync(tempScriptPath)) {
    try {
      unlinkSync(tempScriptPath);
      log('  Removed temporary script', 'yellow');
    } catch (err) {
      // File might already be deleted
    }
  }
  
  log('✓ Cleanup complete', 'green');
}

// Handle CTRL+C (SIGINT)
process.on('SIGINT', () => {
  log('\n\n✗ Received SIGINT (CTRL+C)', 'red');
  cleanup();
  process.exit(130); // Standard exit code for SIGINT
});

// Handle SIGTERM
process.on('SIGTERM', () => {
  log('\n\n✗ Received SIGTERM', 'red');
  cleanup();
  process.exit(143); // Standard exit code for SIGTERM
});

// Handle normal exit
process.on('exit', () => {
  // Final cleanup in case it wasn't done
  for (const proc of activeProcesses) {
    if (proc && !proc.killed) {
      try {
        proc.kill('SIGKILL');
      } catch (err) {
        // Ignore errors during exit
      }
    }
  }
});

function executeCommand(command, args = [], options = {}) {
  return new Promise((resolve, reject) => {
    log(`\n→ Executing: ${command} ${args.join(' ')}`, 'cyan');
    
    const proc = spawn(command, args, {
      stdio: 'inherit',
      shell: true,
      ...options
    });

    // Track this process for cleanup
    activeProcesses.add(proc);

    proc.on('close', (code) => {
      // Remove from active processes
      activeProcesses.delete(proc);
      
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`Command failed with exit code ${code}`));
      }
    });

    proc.on('error', (err) => {
      // Remove from active processes
      activeProcesses.delete(proc);
      reject(err);
    });
  });
}

function checkCommandExists(command) {
  try {
    execSync(`which ${command}`, { stdio: 'pipe' });
    return true;
  } catch (error) {
    return false;
  }
}

function checkPythonPackage(packageName, pythonPath = 'python3') {
  try {
    execSync(`${pythonPath} -c "import ${packageName}"`, { stdio: 'pipe' });
    return true;
  } catch (error) {
    return false;
  }
}

function isMacOS() {
  return os.platform() === 'darwin';
}

function getVenvPath() {
  return join(__dirname, 'venv');
}

function getVenvPython() {
  return join(getVenvPath(), 'bin', 'python3');
}

function getVenvPip() {
  return join(getVenvPath(), 'bin', 'pip3');
}

async function checkAndInstallPython() {
  log('\n=== Checking Python Installation ===', 'blue');
  
  if (!checkCommandExists('python3')) {
    log('✗ Python3 is not installed!', 'red');
    log('\nPlease install Python3 first:', 'yellow');
    log('  macOS: brew install python3', 'yellow');
    log('  Ubuntu/Debian: sudo apt install python3 python3-pip', 'yellow');
    log('  Windows: Download from https://www.python.org/downloads/', 'yellow');
    process.exit(1);
  }
  
  log('✓ Python3 is installed', 'green');
  
  const pythonVersion = execSync('python3 --version', { encoding: 'utf-8' });
  log(`  Version: ${pythonVersion.trim()}`, 'cyan');
}

async function checkAndInstallPip() {
  log('\n=== Checking pip Installation ===', 'blue');
  
  if (!checkCommandExists('pip3')) {
    log('✗ pip3 is not installed!', 'red');
    log('Installing pip3...', 'yellow');
    try {
      await executeCommand('python3', ['-m', 'ensurepip', '--upgrade']);
      log('✓ pip3 installed successfully', 'green');
    } catch (error) {
      log('✗ Failed to install pip3', 'red');
      log('Please install pip3 manually', 'yellow');
      process.exit(1);
    }
  } else {
    log('✓ pip3 is installed', 'green');
  }
}

async function setupVirtualEnvironment() {
  const venvPath = getVenvPath();
  
  if (existsSync(venvPath)) {
    log('✓ Virtual environment already exists', 'green');
    return;
  }
  
  log('Creating virtual environment...', 'yellow');
  try {
    await executeCommand('python3', ['-m', 'venv', venvPath]);
    log('✓ Virtual environment created', 'green');
  } catch (error) {
    log('✗ Failed to create virtual environment', 'red');
    throw error;
  }
}

async function checkAndInstallFasterWhisper() {
  log('\n=== Checking faster-whisper Installation ===', 'blue');
  
  let pythonPath = 'python3';
  let pipPath = 'pip3';
  
  // On macOS, use virtual environment to avoid externally-managed-environment error
  if (isMacOS()) {
    log('Detected macOS - using virtual environment', 'cyan');
    await setupVirtualEnvironment();
    pythonPath = getVenvPython();
    pipPath = getVenvPip();
  }
  
  if (checkPythonPackage('faster_whisper', pythonPath)) {
    log('✓ faster-whisper is already installed', 'green');
    return pythonPath;
  }
  
  log('✗ faster-whisper is not installed', 'yellow');
  log('Installing faster-whisper...', 'yellow');
  
  try {
    if (isMacOS()) {
      await executeCommand(pipPath, ['install', 'faster-whisper', '--upgrade']);
    } else {
      // On Linux/Windows, try with --user flag first
      try {
        await executeCommand('pip3', ['install', 'faster-whisper', '--upgrade', '--user']);
      } catch (err) {
        // If --user fails, try without it
        await executeCommand('pip3', ['install', 'faster-whisper', '--upgrade']);
      }
    }
    log('✓ faster-whisper installed successfully', 'green');
    return pythonPath;
  } catch (error) {
    log('✗ Failed to install faster-whisper', 'red');
    throw error;
  }
}

async function generateSubtitles(videoPath, modelName = 'large-v2', pythonPath = 'python3') {
  log('\n=== Generating Subtitles ===', 'blue');
  
  const absolutePath = resolve(videoPath);
  
  if (!existsSync(absolutePath)) {
    log(`✗ Video file not found: ${absolutePath}`, 'red');
    process.exit(1);
  }
  
  log(`✓ Video file found: ${absolutePath}`, 'green');
  log(`Model: ${modelName}`, 'cyan');
  log(`Python: ${pythonPath}`, 'cyan');
  
  const outputPath = absolutePath.replace(/\.[^/.]+$/, '.srt');
  log(`Output: ${outputPath}`, 'cyan');
  
  // Create a Python script to run faster-whisper
  const pythonScript = `
import sys
from faster_whisper import WhisperModel
import os

def format_timestamp(seconds):
    """Convert seconds to SRT timestamp format (HH:MM:SS,mmm)"""
    hours = int(seconds // 3600)
    minutes = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    millis = int((seconds % 1) * 1000)
    return f"{hours:02d}:{minutes:02d}:{secs:02d},{millis:03d}"

def generate_srt(video_path, model_name, output_path):
    import os.path
    from pathlib import Path
    
    # Check if model is already cached
    cache_dir = Path.home() / ".cache" / "huggingface" / "hub"
    model_exists = any(cache_dir.glob(f"*{model_name}*")) if cache_dir.exists() else False
    
    print(f"\\n→ Loading model: {model_name}")
    if not model_exists:
        print("  Downloading model... This may take a while on first run.")
    
    # Use GPU if available, otherwise CPU
    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    
    if not model_exists:
        print("  ✓ Model downloaded and loaded")
    else:
        print("  ✓ Model loaded from cache")
    
    print(f"\\n→ Transcribing video: {video_path}")
    print("  Detecting language and analyzing audio...")
    print("  Please wait, this may take a moment...\\n")
    
    segments, info = model.transcribe(
        video_path,
        beam_size=5,
        language=None,  # Auto-detect language
        vad_filter=True  # Voice activity detection
    )
    
    # Get total duration
    total_duration = info.duration
    
    print(f"✓ Detected language: {info.language} (probability: {info.language_probability:.2%})")
    print(f"  Video duration: {int(total_duration // 60)}m {int(total_duration % 60)}s")
    print("  Transcription starting...\\n")
    print("=" * 80)
    
    with open(output_path, 'w', encoding='utf-8') as f:
        segment_count = 0
        for i, segment in enumerate(segments, start=1):
            start_time = format_timestamp(segment.start)
            end_time = format_timestamp(segment.end)
            text = segment.text.strip()
            
            # Write to SRT file
            f.write(f"{i}\\n")
            f.write(f"{start_time} --> {end_time}\\n")
            f.write(f"{text}\\n\\n")
            
            # Calculate progress percentage
            progress_percent = int((segment.start / total_duration) * 100)
            
            # Print real-time progress with percentage and timestamp
            timestamp_display = f"[{start_time.split(',')[0]}]"
            percent_display = f"[{progress_percent}%]"
            print(f"\\033[33m{percent_display}\\033[0m \\033[36m{timestamp_display}\\033[0m {text}")
            
            segment_count = i
    
    print("=" * 80)
    print(f"\\n✓ Subtitles generated successfully!")
    print(f"  Total segments: {segment_count}")
    print(f"  Output file: {output_path}")

if __name__ == "__main__":
    video_path = """${absolutePath}"""
    model_name = """${modelName}"""
    output_path = """${outputPath}"""
    
    try:
        generate_srt(video_path, model_name, output_path)
    except Exception as e:
        print(f"\\n✗ Error: {e}", file=sys.stderr)
        sys.exit(1)
`;
  
  log('\n→ Running Whisper transcription...', 'cyan');
  
  // Write Python script to a temporary file
  tempScriptPath = join(__dirname, `whisper_script_${randomBytes(8).toString('hex')}.py`);
  
  try {
    writeFileSync(tempScriptPath, pythonScript, 'utf-8');
    log(`  Created temporary script: ${tempScriptPath}`, 'cyan');
    
    await executeCommand(pythonPath, [tempScriptPath]);
    
    log(`\n✓ SUCCESS! Subtitles saved to: ${outputPath}`, 'green');
  } catch (error) {
    log('\n✗ Failed to generate subtitles', 'red');
    throw error;
  } finally {
    // Clean up temporary file
    if (tempScriptPath && existsSync(tempScriptPath)) {
      unlinkSync(tempScriptPath);
      log(`  Cleaned up temporary script`, 'cyan');
      tempScriptPath = null;
    }
  }
}

async function main() {
  log('╔═══════════════════════════════════════════════╗', 'blue');
  log('║   Whisper Subtitle Generator (faster-whisper) ║', 'blue');
  log('╚═══════════════════════════════════════════════╝', 'blue');
  
  // Check command line arguments
  if (process.argv.length < 3) {
    log('\n✗ Error: No video file specified', 'red');
    log('\nUsage:', 'yellow');
    log('  node generate-subtitles.js <path-to-video-file> [model]', 'yellow');
    log('\nExample:', 'yellow');
    log('  node generate-subtitles.js ./video.mp4', 'yellow');
    log('  node generate-subtitles.js ./video.mp4 large-v2', 'yellow');
    log('\nAvailable models:', 'cyan');
    log('  tiny, base, small, medium, large-v1, large-v2, large-v3', 'cyan');
    process.exit(1);
  }
  
  const videoPath = process.argv[2];
  const modelName = process.argv[3] || 'large-v2';
  
  try {
    // Check and install dependencies
    await checkAndInstallPython();
    await checkAndInstallPip();
    const pythonPath = await checkAndInstallFasterWhisper();
    
    // Generate subtitles
    await generateSubtitles(videoPath, modelName, pythonPath);
    
    log('\n✓ All done!', 'green');
  } catch (error) {
    log(`\n✗ Fatal error: ${error.message}`, 'red');
    process.exit(1);
  }
}

main();

