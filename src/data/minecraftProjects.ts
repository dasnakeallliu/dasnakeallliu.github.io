export interface MinecraftProject {
  id: string;
  title: string;
  version: string;
  loader:
    | 'Forge'
    | 'Fabric'
    | 'NeoForge'
    | 'Forge / NeoForge'
    | 'Datapack'
    | 'Plugin'
    | 'Other';
  summary: string;
  tags: string[];
  status: 'ACTIVE' | 'RELEASED' | 'WIP' | 'ARCHIVED';
  repoUrl?: string;
  downloadUrl?: string;
}

/**
 * Minecraft projects rendered as Starfleet LCARS project cards on the
 * Earth (SOL-03) sector page.
 */
export const MINECRAFT_PROJECTS: MinecraftProject[] = [
  {
    id: 'just-enough-agents',
    title: 'Just Enough Agents (JEA)',
    version: '1.7.10 – 26.4.1',
    loader: 'Forge / NeoForge',
    summary:
      'In-game AI Agents for Minecraft featuring BYOK multi-provider LLMs, Local MCP server & agent bridge, Floating Sight HUD, JEI/EMI/NEI & Jade integration, live Crafting Tree solver, visual tech-tree graphs, SKILL.md manager, and safe mcfunction & ComputerCraft Lua generation.',
    tags: ['AI Agents', 'MCP', 'Forge', 'NeoForge', 'Java', 'JEI/EMI', 'GregTech'],
    status: 'ACTIVE',
    repoUrl: 'https://github.com/dasnakeallliu/Just-Enough-Agents-AI-agents-in-Minecraft',
  },
  {
    id: 'jea-player-actions',
    title: 'JEA Player Actions',
    version: '26.4',
    loader: 'NeoForge',
    summary:
      'Addon for Just Enough Agents (NeoForge 26.4) giving in-game LLMs and Local MCP agents 19 structured tools for player movement, camera aiming, combat, mining, world/container interaction, and chat — with per-category permissions, safe bounds, fair-play checks, and an F8 emergency stop.',
    tags: ['JEA Addon', 'NeoForge', 'AI Agents', 'MCP', 'Java 25'],
    status: 'ACTIVE',
    repoUrl: 'https://github.com/dasnakeallliu/jeaplayeraction',
  },
  {
    id: 'the-dragon-slayer',
    title: 'TheDragonSlayer',
    version: '26.4',
    loader: 'NeoForge',
    summary:
      'Addon for Just Enough Agents (NeoForge 26.4) that raises the AI agent ReAct tool-calling step limit from 20 to 20,000 across the orchestrator, client/server configs, and JEA settings UI, with runtime /tds step commands.',
    tags: ['JEA Addon', 'NeoForge', 'Mixins', 'AI Agents', 'Java 25'],
    status: 'ACTIVE',
    repoUrl: 'https://github.com/dasnakeallliu/thedragonslayer',
  },
  {
    id: 'legacy-metal-lib',
    title: 'Legacy Metal Lib',
    version: '1.21.1',
    loader: 'NeoForge',
    summary:
      'Minecraft 1.21.1 NeoForge mod adding classic metals (AbyssalCraft, The Betweenlands) and Mekanism 10.7+ / GTCEu Modern compatibility for Thaumaturge, Twilight Forest, and Astral Sorcery.',
    tags: ['NeoForge', 'Java', 'Mekanism', 'GTCEu Modern', 'Classic Metals'],
    status: 'ACTIVE',
    repoUrl: 'https://github.com/dasnakeallliu/legacymetalib',
  },
];
