export interface OtherProject {
  id: string;
  title: string;
  category: string;
  stack: string;
  summary: string;
  tags: string[];
  status: 'ACTIVE' | 'RELEASED' | 'WIP' | 'ARCHIVED';
  repoUrl?: string;
  downloadUrl?: string;
  liveUrl?: string;
}

/**
 * Non-Minecraft projects rendered as Starfleet LCARS project cards on the
 * Jupiter (SOL-05) sector page.
 */
export const OTHER_PROJECTS: OtherProject[] = [
  {
    id: 'ollama-wizard',
    title: 'OllamaWizard',
    category: 'Desktop Utility · Windows GUI',
    stack: 'C# · .NET 9',
    summary:
      'Standalone Windows GUI installer for Ollama with automatic GPU/VRAM hardware detection, spec-based open-source LLM recommendations across 22 models, custom install & model storage paths, and live download/pull progress streaming.',
    tags: ['C#', '.NET 9', 'Ollama', 'Local LLMs', 'Windows GUI', 'Open Source'],
    status: 'ACTIVE',
    repoUrl: 'https://github.com/dasnakeallliu/OllamaWizard',
    downloadUrl: 'https://github.com/dasnakeallliu/OllamaWizard/releases',
  },
];
