# @involvex/bun-x-poster

Simple X/Twitter poster using Bun + WebView2. No API needed.

## Setup

```bash
bun install
cp .env.example .env
# Edit .env with your X credentials
```

## Usage

```bash
# Post text directly
bun run src/x_poster.ts "Hello world #post"

# Set default text
bun run src/x_poster.ts --set-text "My default"

# Open X with pre-filled text, auto-submits after 5 min
bun run src/x_poster.ts "Your content #hashtags"
```

## How It Works

- Opens x.com/compose/post with your text pre-filled
- Uses WebView2 (Windows native)
- Auto-submits with Ctrl+Enter
- Window auto-closes after 5 minutes

## Requirements

- Windows (WebView2)
- Bun >= 1.3
