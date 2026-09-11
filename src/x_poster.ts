#!/usr/bin/env bun

import { Webview, SizeHint } from "webview-bun";
import * as fs from "fs";
import * as path from "path";

const ENV_FILE = ".env";
const POSTER_CONFIG = ".poster_config.json";

interface Config {
  defaultText: string;
  autoCloseMinutes: number;
}

function defaultConfig(): Config {
  return {
    defaultText: "",
    autoCloseMinutes: 5,
  };
}

function loadConfig(): Config {
  if (!fs.existsSync(POSTER_CONFIG)) return defaultConfig();
  try {
    return {
      ...defaultConfig(),
      ...JSON.parse(fs.readFileSync(POSTER_CONFIG, "utf-8")),
    };
  } catch {
    return defaultConfig();
  }
}

function saveConfig(config: Config): void {
  fs.writeFileSync(POSTER_CONFIG, JSON.stringify(config, null, 2));
}

function loadEnv(): Record<string, string> {
  if (!fs.existsSync(ENV_FILE)) return {};
  const env: Record<string, string> = {};
  const content = fs.readFileSync(ENV_FILE, "utf-8");
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith("#") && trimmed.includes("=")) {
      const [key, ...valueParts] = trimmed.split("=");
      env[key.trim()] = valueParts.join("=").trim();
    }
  }
  return env;
}

function ensureEnv(): void {
  if (fs.existsSync(ENV_FILE)) return;
  const envExample = `# X/Twitter credentials (for WebView2 posting)
X_USERNAME=your_x_username
X_PASSWORD=your_x_password
`;
  fs.writeFileSync(ENV_FILE, envExample);
  console.log("Created .env file - please edit it with your credentials");
}

function showHelp(): void {
  console.log(`
=== X Poster ===

Usage:
  bun run src/x_poster.ts --login
  bun run src/x_poster.ts "Your post text here"
  bun run src/x_poster.ts --help
  bun run src/x_poster.ts --set-text "Default text"

Options:
  --login             Open X login in WebView2
  --help              Show this help
  --set-text "text"   Set default text template

Examples:
  bun run src/x_poster.ts --login
  bun run src/x_poster.ts "Hello world #NSFW"
  bun run src/x_poster.ts --set-text "Check out this content"
    `);
}

async function openLoginView(): Promise<void> {
  const webview = new Webview(true, {
    width: 1200,
    height: 800,
    hint: SizeHint.NONE,
  });

  webview.title = "X Poster — Login";

  webview.init(`
    window.addEventListener('load', function() {
      var tries = 0;
      var maxTries = 100;

      function checkLogin() {
        tries++;
        var currentUrl = window.location.href;
        if (currentUrl.includes('x.com/home') || currentUrl.includes('x.com/intent')) {
          console.log('LOGIN_SUCCESS');
          webview.destroy();
          return;
        }
        if (tries < maxTries) {
          setTimeout(checkLogin, 2000);
        }
      }
      setTimeout(checkLogin, 3000);
    });
  `);

  webview.navigate("https://x.com/login");
  webview.run();
  console.log("Login window opened. Please log in to X.");
  console.log("Window will close automatically after successful login.");
}

async function openXPoster(text: string, config: Config): Promise<void> {
  const webview = new Webview(true, {
    width: 1200,
    height: 800,
    hint: SizeHint.NONE,
  });

  const tweetText = encodeURIComponent(text);
  webview.title = "X Poster";

  webview.init(`
    window.addEventListener('load', function() {
      var tries = 0;
      var maxTries = 20;
      
      function trySubmit() {
        tries++;
        var textarea = document.querySelector('[data-testid="tweetTextarea_0"]') ||
                       document.querySelector('[placeholder*="happening"]') ||
                       document.querySelector('div[role="textbox"]');
        
        if (!textarea && tries < maxTries) {
          setTimeout(trySubmit, 500);
          return;
        }
        
        if (textarea) {
          textarea.focus();
          textarea.dispatchEvent(new Event('focus', { bubbles: true }));
          
          setTimeout(function() {
            var event = new KeyboardEvent('keydown', {
              key: 'Enter', code: 'Enter', which: 13, keyCode: 13,
              ctrlKey: true, metaKey: true, bubbles: true
            });
            textarea.dispatchEvent(event);
            
            setTimeout(function() {
              var btn = document.querySelector('[data-testid="tweetButton"]:not([disabled])');
              if (btn) {
                btn.click();
                console.log('POST_SUBMITTED');
              }
            }, 500);
          }, 1000);
        }
      }
      
      setTimeout(trySubmit, 3000);
    });
  `);

  const url = "https://x.com/compose/post?text=" + tweetText;
  webview.navigate(url);

  const autoCloseMs = config.autoCloseMinutes * 60 * 1000;
  const timer = setTimeout(() => {
    console.log("Auto-closing after " + config.autoCloseMinutes + " minutes");
    webview.destroy();
  }, autoCloseMs);

  webview.run();
  clearTimeout(timer);
  console.log("Window closed");
}

async function main() {
  const args = process.argv.slice(2);
  let config = loadConfig();

  if (args[0] === "--login") {
    console.log("Opening X login...");
    await openLoginView();
    return;
  }

  if (args.length === 0 || args[0] === "--help" || args[0] === "-h") {
    showHelp();
    return;
  }

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--set-text" && i + 1 < args.length) {
      config.defaultText = args[++i];
      saveConfig(config);
      console.log("Default text set to: " + config.defaultText);
      return;
    }
  }

  const text = args.join(" ");

  if (!text) {
    console.log('No text provided. Use: bun run src/x_poster.ts "Your text"');
    console.log(
      'Or set a default: bun run src/x_poster.ts --set-text "Default text"',
    );
    return;
  }

  console.log("Opening X with text:");
  console.log(text.substring(0, 100) + (text.length > 100 ? "..." : ""));
  console.log("");

  await openXPoster(text, config);
}

main().catch(console.error);
