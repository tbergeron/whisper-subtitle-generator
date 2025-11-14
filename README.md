# Whisper Subtitle Generator

A Node.js script that automatically downloads and installs faster-whisper and generates SRT subtitles from video files using OpenAI's Whisper model.

## Features

- 🚀 Automatic installation of dependencies (faster-whisper)
- 🍎 macOS-friendly: Automatically uses virtual environment on macOS to avoid Homebrew Python conflicts
- 📦 Automatic model download (large-v2 by default)
- 🎬 Supports all common video formats (MP4, MKV, AVI, MOV, etc.)
- 📝 Generates standard SRT subtitle files
- 🔍 Automatic language detection
- ⚡ Real-time transcription output - see what's being transcribed as it happens!
- 💬 Verbose output for easy debugging
- 🎯 Voice Activity Detection (VAD) for better accuracy
- 🛡️ Graceful shutdown - CTRL+C properly kills all subprocesses and cleans up

## Prerequisites

- Node.js (v14 or higher)
- Python 3.7 or higher
- pip3

The script will automatically check for and guide you through installing missing dependencies.

## Installation

1. Clone or navigate to this directory
2. No npm packages needed - uses only Node.js built-in modules!

## Usage

### Basic Usage

```bash
node generate-subtitles.js path/to/video.mp4
```

### Specify a Different Model

```bash
node generate-subtitles.js path/to/video.mp4 large-v3
```

### Available Models

- `tiny` - Fastest, lowest accuracy
- `base` - Fast, moderate accuracy
- `small` - Balanced speed/accuracy
- `medium` - Slower, better accuracy
- `large-v1` - High accuracy
- `large-v2` - Higher accuracy (default)
- `large-v3` - Highest accuracy, slowest

## Output

The script will:
1. Check for Python and pip installation
2. Install faster-whisper if not already installed
3. Download the specified Whisper model (on first run)
4. Transcribe the video file
5. Generate an SRT file in the same directory as the input video

Example:
- Input: `~/Videos/my-video.mp4`
- Output: `~/Videos/my-video.srt`

## Example Output

```
╔═══════════════════════════════════════════════╗
║   Whisper Subtitle Generator (faster-whisper) ║
╚═══════════════════════════════════════════════╝

=== Checking Python Installation ===
✓ Python3 is installed
  Version: Python 3.11.5

=== Checking pip Installation ===
✓ pip3 is installed

=== Checking faster-whisper Installation ===
✓ faster-whisper is already installed

=== Generating Subtitles ===
✓ Video file found: /path/to/video.mp4
Model: large-v2
Output: /path/to/video.srt

→ Loading model: large-v2
  ✓ Model loaded from cache

→ Transcribing video: /path/to/video.mp4
  Detecting language and analyzing audio...
  Please wait, this may take a moment...

✓ Detected language: en (probability: 99.85%)
  Video duration: 5m 30s
  Transcription starting...

================================================================================
[0%] [00:00:00] Welcome to this video tutorial
[1%] [00:00:03] Today we're going to learn about AI transcription
[2%] [00:00:07] Let's get started with the basics
[3%] [00:00:12] First, you need to install the required dependencies
[5%] [00:00:18] This process is completely automated
... (continues as video is transcribed)
[98%] [00:05:25] Thanks for watching!
================================================================================

✓ Subtitles generated successfully!
  Total segments: 25
  Output file: /path/to/video.srt

✓ SUCCESS! Subtitles saved to: /path/to/video.srt

✓ All done!
```

## How It Works

### macOS Users
The script automatically detects macOS and creates a virtual environment in the project directory (`venv/`) to avoid conflicts with Homebrew's externally-managed Python environment. This is completely transparent - you don't need to do anything special!

### Linux/Windows Users
The script will attempt to install packages using pip with the `--user` flag, or system-wide if that fails.

## Troubleshooting

### Python Not Found
Install Python 3:
- **macOS**: `brew install python3`
- **Ubuntu/Debian**: `sudo apt install python3 python3-pip`
- **Windows**: Download from https://www.python.org/downloads/

### macOS: "externally-managed-environment" Error
This is handled automatically! The script creates a virtual environment to bypass this Homebrew Python restriction.

### Model Download Issues
The model will be downloaded automatically on first use. Ensure you have:
- Stable internet connection
- Sufficient disk space (~3GB for large-v2 model)

### Performance Tips
- Use GPU version for faster transcription (requires CUDA setup)
- Use smaller models (tiny, base, small) for faster processing
- Use large models (large-v2, large-v3) for best accuracy

### Interrupting the Script
If you need to stop the script during transcription (CTRL+C), it will:
- Gracefully kill all running Python subprocesses
- Clean up temporary script files
- Exit cleanly without leaving orphaned processes

## License

MIT

