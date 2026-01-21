import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { AiCommand, InsertAiCommand, Settings, InsertSettings } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { PlusIcon, TrashIcon, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export default function AiControls() {
  const { toast } = useToast();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [trigger, setTrigger] = useState("");
  const [prompt, setPrompt] = useState("");
  const [responseType, setResponseType] = useState("direct");

  // Groq AI Settings
  const [aiModel, setAiModel] = useState("llama-3.3-70b-versatile");
  const [temperature, setTemperature] = useState([7]);
  const [aiPersonality, setAiPersonality] = useState("Casual");

  const [maxChars, setMaxChars] = useState([1000]);
  const [energy, setEnergy] = useState("Balanced");
  const [topicAllowlist, setTopicAllowlist] = useState("");
  const [topicBlocklist, setTopicBlocklist] = useState("");
  const [streamerVoiceOnlyMode, setStreamerVoiceOnlyMode] = useState(false);

  // Phase 5 (1–5)
  const [phase5TextAiProvider, setPhase5TextAiProvider] = useState("groq");
  const [phase5ProviderApproved, setPhase5ProviderApproved] = useState(false);
  const [phase5TonePreset, setPhase5TonePreset] = useState("Friendly Casual");
  const [phase5ResponsePrefix, setPhase5ResponsePrefix] = useState("");
  const [phase5AllowMarkdown, setPhase5AllowMarkdown] = useState(false);
  const [phase5SplitMode, setPhase5SplitMode] = useState("single");
  const [phase5EmojiEnabled, setPhase5EmojiEnabled] = useState(true);
  const [phase5EmojiFrequency, setPhase5EmojiFrequency] = useState([30]);
  const [phase5Humor, setPhase5Humor] = useState([50]);
  const [phase5Sass, setPhase5Sass] = useState([20]);
  const [phase5Emotion, setPhase5Emotion] = useState([50]);
  const [phase5Anger, setPhase5Anger] = useState([0]);
  const [phase5Happiness, setPhase5Happiness] = useState([50]);
  const [phase5PerUserContextEnabled, setPhase5PerUserContextEnabled] = useState(true);
  const [phase5PerUserContextDepth, setPhase5PerUserContextDepth] = useState([5]);

  const [phase5ProfanityHandling, setPhase5ProfanityHandling] = useState("allow");
  const [phase5ProfanityLimitMode, setPhase5ProfanityLimitMode] = useState("unlimited");
  const [phase5ProfanityLimitCount, setPhase5ProfanityLimitCount] = useState([2]);
  const [phase5ProfanityReplacementStyle, setPhase5ProfanityReplacementStyle] = useState("silly");

  const [phase5CharacterTemplate, setPhase5CharacterTemplate] = useState("");
  const [phase5CharacterNotes, setPhase5CharacterNotes] = useState("");

  const [phase5Filter1Enabled, setPhase5Filter1Enabled] = useState(false);
  const [phase5Filter1, setPhase5Filter1] = useState("");
  const [phase5Filter2Enabled, setPhase5Filter2Enabled] = useState(false);
  const [phase5Filter2, setPhase5Filter2] = useState("");
  const [phase5Filter3Enabled, setPhase5Filter3Enabled] = useState(false);
  const [phase5Filter3, setPhase5Filter3] = useState("");
  const [phase5Filter4Enabled, setPhase5Filter4Enabled] = useState(false);
  const [phase5Filter4, setPhase5Filter4] = useState("");
  const [phase5Filter5Enabled, setPhase5Filter5Enabled] = useState(false);
  const [phase5Filter5, setPhase5Filter5] = useState("");

  const { data: commands = [], isLoading } = useQuery<AiCommand[]>({
    queryKey: ["/api/commands"],
  });

  const { data: settings } = useQuery<Settings[]>({
    queryKey: ["/api/settings"],
  });

  useEffect(() => {
    if (settings && settings.length > 0) {
      const setting = settings[0];

      // Base AI controls
      setAiModel((setting as any).dachipoolAiModel || "llama-3.3-70b-versatile");
      setTemperature([((setting as any).dachipoolAiTemp ?? 7)]);
      setMaxChars([((setting as any).dachipoolMaxChars ?? 1000)]);
      setEnergy((setting as any).dachipoolEnergy || "Balanced");
      setAiPersonality((setting as any).aiPersonality || "Casual");

      setTopicAllowlist(((setting as any).topicAllowlist || []).join(", "));
      setTopicBlocklist(((setting as any).topicBlocklist || []).join(", "));
      setStreamerVoiceOnlyMode(!!(setting as any).streamerVoiceOnlyMode);

      // Phase 5 (1–5)
      setPhase5TextAiProvider((setting as any).phase5TextAiProvider || "groq");
      setPhase5ProviderApproved(!!(setting as any).phase5ProviderApproved);
      setPhase5TonePreset((setting as any).phase5TonePreset || "Friendly Casual");
      setPhase5ResponsePrefix((setting as any).phase5ResponsePrefix || "");
      setPhase5AllowMarkdown(!!(setting as any).phase5AllowMarkdown);
      setPhase5SplitMode((setting as any).phase5SplitMode || "single");
      setPhase5EmojiEnabled((setting as any).phase5EmojiEnabled !== false);
      setPhase5EmojiFrequency([((setting as any).phase5EmojiFrequency ?? 30)]);
      setPhase5Humor([((setting as any).phase5Humor ?? 50)]);
      setPhase5Sass([((setting as any).phase5Sass ?? 20)]);
      setPhase5Emotion([((setting as any).phase5Emotion ?? 50)]);
      setPhase5Anger([((setting as any).phase5Anger ?? 0)]);
      setPhase5Happiness([((setting as any).phase5Happiness ?? 50)]);
      setPhase5PerUserContextEnabled((setting as any).phase5PerUserContextEnabled !== false);
      setPhase5PerUserContextDepth([((setting as any).phase5PerUserContextDepth ?? 5)]);

      setPhase5ProfanityHandling((setting as any).phase5ProfanityHandling || "allow");
      setPhase5ProfanityLimitMode((setting as any).phase5ProfanityLimitMode || "unlimited");
      setPhase5ProfanityLimitCount([((setting as any).phase5ProfanityLimitCount ?? 2)]);
      setPhase5ProfanityReplacementStyle((setting as any).phase5ProfanityReplacementStyle || "silly");

      setPhase5CharacterTemplate((setting as any).phase5CharacterTemplate || "");
      setPhase5CharacterNotes((setting as any).phase5CharacterNotes || "");

      setPhase5Filter1Enabled(!!(setting as any).phase5Filter1Enabled);
      setPhase5Filter1((setting as any).phase5Filter1 || "");
      setPhase5Filter2Enabled(!!(setting as any).phase5Filter2Enabled);
      setPhase5Filter2((setting as any).phase5Filter2 || "");
      setPhase5Filter3Enabled(!!(setting as any).phase5Filter3Enabled);
      setPhase5Filter3((setting as any).phase5Filter3 || "");
      setPhase5Filter4Enabled(!!(setting as any).phase5Filter4Enabled);
      setPhase5Filter4((setting as any).phase5Filter4 || "");
      setPhase5Filter5Enabled(!!(setting as any).phase5Filter5Enabled);
      setPhase5Filter5((setting as any).phase5Filter5 || "");
    }
  }, [settings]);

  const createCommandMutation = useMutation({
    mutationFn: (data: InsertAiCommand) => apiRequest("POST", "/api/commands", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/commands"] });
      toast({
        title: "Command created",
        description: "Your AI command has been created successfully.",
      });
      setDialogOpen(false);
      setTrigger("");
      setPrompt("");
      setResponseType("direct");
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create command. Please try again.",
        variant: "destructive",
      });
    },
  });

  const deleteCommandMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/commands/${id}`, undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/commands"] });
      toast({
        title: "Command deleted",
        description: "The command has been removed.",
      });
    },
  });

  const toggleCommandMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      apiRequest("PATCH", `/api/commands/${id}`, { enabled }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/commands"] });
    },
  });

  const updateAiSettingsMutation = useMutation({
    mutationFn: (data: Partial<InsertSettings>) => 
      settings && settings.length > 0
        ? apiRequest("PATCH", `/api/settings/${settings[0].id}`, data)
        : apiRequest("POST", "/api/settings", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/settings"] });
      toast({
        title: "AI Settings saved",
        description: "Your AI configuration has been updated.",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to save AI settings. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSaveAiSettings = () => {
    const allowlist = topicAllowlist
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const blocklist = topicBlocklist
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    updateAiSettingsMutation.mutate({
      // Base model settings
      dachipoolAiModel: aiModel,
      dachipoolAiTemp: temperature[0],
      dachipoolMaxChars: maxChars[0],
      dachipoolEnergy: energy,
      aiPersonality,

      // Topics + voice mode
      topicAllowlist: allowlist,
      topicBlocklist: blocklist,
      streamerVoiceOnlyMode,

      // Phase 5 (1–5)
      phase5TextAiProvider,
      phase5ProviderApproved,
      phase5TonePreset,
      phase5ResponsePrefix,
      phase5AllowMarkdown,
      phase5SplitMode,
      phase5EmojiEnabled,
      phase5EmojiFrequency: phase5EmojiFrequency[0],
      phase5Humor: phase5Humor[0],
      phase5Sass: phase5Sass[0],
      phase5Emotion: phase5Emotion[0],
      phase5Anger: phase5Anger[0],
      phase5Happiness: phase5Happiness[0],
      phase5PerUserContextEnabled,
      phase5PerUserContextDepth: phase5PerUserContextDepth[0],

      phase5ProfanityHandling,
      phase5ProfanityLimitMode,
      phase5ProfanityLimitCount: phase5ProfanityLimitCount[0],
      phase5ProfanityReplacementStyle,

      phase5CharacterTemplate,
      phase5CharacterNotes,

      phase5Filter1Enabled,
      phase5Filter1,
      phase5Filter2Enabled,
      phase5Filter2,
      phase5Filter3Enabled,
      phase5Filter3,
      phase5Filter4Enabled,
      phase5Filter4,
      phase5Filter5Enabled,
      phase5Filter5,
    });
  };

  const handleCreateCommand = () => {
    if (!trigger || !prompt) {
      toast({
        title: "Missing fields",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    createCommandMutation.mutate({
      trigger,
      prompt,
      responseType,
      enabled: true,
    });
  };

  const personalityDescriptions: Record<string, string> = {
    Casual: "Friendly and relaxed, like chatting with a friend",
    Comedy: "Witty and humorous, always ready with a joke",
    Quirky: "Unique and playful with unexpected responses",
    Serious: "Professional and focused, straight to the point",
    Gaming: "Energetic gamer vibes with gaming references",
    Professional: "Polished and business-like communication",
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground" data-testid="page-title-ai-controls">AI Custom Commands</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Configure AI personality, model settings, and custom commands
        </p>
      </div>



      <Card data-testid="card-phase5-settings">
        <CardHeader>
          <CardTitle>Phase 5 — Text AI Setup (1–5)</CardTitle>
          <CardDescription>
            Full Phase 5 configuration applied between message selection and the AI call.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="space-y-2">
                <Label>Text AI Provider</Label>
                <Select value={phase5TextAiProvider} onValueChange={setPhase5TextAiProvider}>
                  <SelectTrigger data-testid="select-phase5-provider">
                    <SelectValue placeholder="Select provider" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="groq">Groq (wired, default)</SelectItem>
                    <SelectItem value="openai">ChatGPT / OpenAI (API only)</SelectItem>
                    <SelectItem value="anthropic">Claude / Anthropic (API only)</SelectItem>
                    <SelectItem value="xai">Grok / xAI (API only)</SelectItem>
                    <SelectItem value="local">Local / offline (not wired)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1 text-xs text-muted-foreground">
                {phase5TextAiProvider === "groq" && (
                  <>
                    <p>Groq Llama 3.3 70B: ~$0.59/M input and ~$0.79/M output tokens (very cheap, high speed).</p>
                    <p>Uses your GROQ_API_KEY from the .env file. No extra login needed inside StreamDachi.</p>
                  </>
                )}
                {phase5TextAiProvider === "openai" && (
                  <>
                    <p>OpenAI GPT models: roughly $0.40–$3.50 per 1M input tokens and $0.10–$28 per 1M output tokens depending on the model.</p>
                    <p>You must bring your own OpenAI API key via OPENAI_API_KEY in .env. This build does not log in to ChatGPT.com directly.</p>
                  </>
                )}
                {phase5TextAiProvider === "anthropic" && (
                  <>
                    <p>Claude Sonnet / Haiku models: typically around $1–$3 per 1M input tokens and $1–$15 per 1M output tokens.</p>
                    <p>Requires an Anthropic API key (ANTHROPIC_API_KEY) configured in your environment.</p>
                  </>
                )}
                {phase5TextAiProvider === "xai" && (
                  <>
                    <p>Grok models: priced in a similar range to other top-tier models, with fast options and a small free tier on the web.</p>
                    <p>Requires an xAI API key (XAI_API_KEY). This build does not handle X / Twitter login directly.</p>
                  </>
                )}
                {phase5TextAiProvider === "local" && (
                  <p>Local / offline: placeholder only. You would need to wire a local model server yourself.</p>
                )}
                {!phase5TextAiProvider && (
                  <p>Select a provider to see cost notes and login instructions.</p>
                )}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  id="phase5-approve-provider"
                  type="checkbox"
                  checked={phase5ProviderApproved}
                  onChange={(e) => setPhase5ProviderApproved(e.target.checked)}
                  className="h-4 w-4"
                />
                <Label htmlFor="phase5-approve-provider" className="text-xs">
                  I understand this may use my own API credits and I approve Phase 5 using this provider.
                </Label>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Model</Label>
              <Input
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value)}
                placeholder="llama-3.3-70b-versatile"
                data-testid="input-ai-model"
              />
              <p className="text-xs text-muted-foreground">
                For Groq: put any supported model id here.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Temperature</Label>
              <Slider value={temperature} onValueChange={setTemperature} max={10} min={0} step={1} />
              <p className="text-xs text-muted-foreground">{temperature[0]}/10</p>
            </div>

            <div className="space-y-2">
              <Label>Max Response Characters</Label>
              <Slider value={maxChars} onValueChange={setMaxChars} max={2000} min={100} step={50} />
              <p className="text-xs text-muted-foreground">{maxChars[0]} chars</p>
            </div>

            <div className="space-y-2">
              <Label>Energy</Label>
              <Select value={energy} onValueChange={setEnergy}>
                <SelectTrigger data-testid="select-energy">
                  <SelectValue placeholder="Select energy" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Low">Low</SelectItem>
                  <SelectItem value="Balanced">Balanced</SelectItem>
                  <SelectItem value="High">High</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Personality</Label>
              <Select value={aiPersonality} onValueChange={setAiPersonality}>
                <SelectTrigger data-testid="select-personality">
                  <SelectValue placeholder="Select personality" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Casual">Casual</SelectItem>
                  <SelectItem value="Hype">Hype</SelectItem>
                  <SelectItem value="Chill">Chill</SelectItem>
                  <SelectItem value="Professional">Professional</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Topic Allowlist (comma separated)</Label>
              <Input value={topicAllowlist} onChange={(e) => setTopicAllowlist(e.target.value)} placeholder="gaming, art, lore" />
            </div>

            <div className="space-y-2">
              <Label>Topic Blocklist (comma separated)</Label>
              <Input value={topicBlocklist} onChange={(e) => setTopicBlocklist(e.target.value)} placeholder="politics, religion" />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label>Streamer Voice Only Mode</Label>
                <p className="text-xs text-muted-foreground">If enabled, AI may SKIP instead of responding.</p>
              </div>
              <Switch checked={streamerVoiceOnlyMode} onCheckedChange={setStreamerVoiceOnlyMode} />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Phase 5 Tone Preset</Label>
              <Select value={phase5TonePreset} onValueChange={setPhase5TonePreset}>
                <SelectTrigger data-testid="select-phase5-tone-preset">
                  <SelectValue placeholder="Select tone preset" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Friendly Casual">Friendly Casual</SelectItem>
                  <SelectItem value="Comedic">Comedic</SelectItem>
                  <SelectItem value="Serious">Serious</SelectItem>
                  <SelectItem value="Chaotic Goblin">Chaotic Goblin</SelectItem>
                  <SelectItem value="Wholesome">Wholesome</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Response Prefix</Label>
              <Input value={phase5ResponsePrefix} onChange={(e) => setPhase5ResponsePrefix(e.target.value)} placeholder="Kryreth:" />
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label>Allow Markdown</Label>
                <p className="text-xs text-muted-foreground">If off, formatting is forced to plain Twitch-safe text.</p>
              </div>
              <Switch checked={phase5AllowMarkdown} onCheckedChange={setPhase5AllowMarkdown} />
            </div>

            <div className="space-y-2">
              <Label>Split Mode</Label>
              <Select value={phase5SplitMode} onValueChange={setPhase5SplitMode}>
                <SelectTrigger>
                  <SelectValue placeholder="Select split mode" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="single">Single line</SelectItem>
                  <SelectItem value="multiline">Multi-line</SelectItem>
                  <SelectItem value="bullets">Bullets</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3">
              <div>
                <Label>Emojis Enabled</Label>
                <p className="text-xs text-muted-foreground">If off, system prompt forbids emojis.</p>
              </div>
              <Switch checked={phase5EmojiEnabled} onCheckedChange={setPhase5EmojiEnabled} />
            </div>

            <div className="space-y-2">
              <Label>Emoji Frequency</Label>
              <Slider value={phase5EmojiFrequency} onValueChange={setPhase5EmojiFrequency} max={100} min={0} step={5} />
              <p className="text-xs text-muted-foreground">{phase5EmojiFrequency[0]}/100</p>
            </div>

            <div className="space-y-2">
              <Label>Humor</Label>
              <Slider value={phase5Humor} onValueChange={setPhase5Humor} max={100} min={0} step={5} />
              <p className="text-xs text-muted-foreground">{phase5Humor[0]}/100</p>
            </div>

            <div className="space-y-2">
              <Label>Sass / Sarcasm</Label>
              <Slider value={phase5Sass} onValueChange={setPhase5Sass} max={100} min={0} step={5} />
              <p className="text-xs text-muted-foreground">{phase5Sass[0]}/100</p>
            </div>

            <div className="space-y-2">
              <Label>Emotion</Label>
              <Slider value={phase5Emotion} onValueChange={setPhase5Emotion} max={100} min={0} step={5} />
              <p className="text-xs text-muted-foreground">{phase5Emotion[0]}/100</p>
            </div>

            <div className="space-y-2" data-testid="slider-phase5-anger">
              <Label>Anger</Label>
              <Slider value={phase5Anger} onValueChange={setPhase5Anger} max={100} min={0} step={5} />
              <p className="text-xs text-muted-foreground">{phase5Anger[0]}/100</p>
            </div>

            <div className="space-y-2" data-testid="slider-phase5-happiness">
              <Label>Happiness</Label>
              <Slider value={phase5Happiness} onValueChange={setPhase5Happiness} max={100} min={0} step={5} />
              <p className="text-xs text-muted-foreground">{phase5Happiness[0]}/100</p>
            </div>

            <div className="flex items-center justify-between rounded-lg border p-3" data-testid="switch-phase5-user-context">
              <div>
                <Label>Per-user memory</Label>
                <p className="text-xs text-muted-foreground">Adds user roles + recent message history into the AI context.</p>
              </div>
              <Switch checked={phase5PerUserContextEnabled} onCheckedChange={setPhase5PerUserContextEnabled} />
            </div>

            {phase5PerUserContextEnabled && (
              <div className="space-y-2" data-testid="slider-phase5-user-context-depth">
                <Label>Memory depth (messages)</Label>
                <Slider value={phase5PerUserContextDepth} onValueChange={setPhase5PerUserContextDepth} max={20} min={0} step={1} />
                <p className="text-xs text-muted-foreground">{phase5PerUserContextDepth[0]} messages</p>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Profanity Handling (input)</Label>
              <Select value={phase5ProfanityHandling} onValueChange={setPhase5ProfanityHandling}>
                <SelectTrigger>
                  <SelectValue placeholder="Select handling" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="allow">Allow</SelectItem>
                  <SelectItem value="replace">Replace</SelectItem>
                  <SelectItem value="block">Block message</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Profanity Limit (output)</Label>
              <Select value={phase5ProfanityLimitMode} onValueChange={setPhase5ProfanityLimitMode}>
                <SelectTrigger>
                  <SelectValue placeholder="Select limit mode" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unlimited">Unlimited</SelectItem>
                  <SelectItem value="limited">Limited</SelectItem>
                  <SelectItem value="none">None</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {phase5ProfanityLimitMode === "limited" && (
              <div className="space-y-2 md:col-span-2">
                <Label>Max Profanity Words</Label>
                <Slider value={phase5ProfanityLimitCount} onValueChange={setPhase5ProfanityLimitCount} max={10} min={0} step={1} />
                <p className="text-xs text-muted-foreground">{phase5ProfanityLimitCount[0]} words</p>
              </div>
            )}

            <div className="space-y-2">
              <Label>Profanity Replacement Style</Label>
              <Select value={phase5ProfanityReplacementStyle} onValueChange={setPhase5ProfanityReplacementStyle}>
                <SelectTrigger>
                  <SelectValue placeholder="Select replacement style" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="silly">Silly (frick)</SelectItem>
                  <SelectItem value="soft">Soft (heck)</SelectItem>
                  <SelectItem value="asterisk">Asterisk (****)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label>Character Template (fictional style)</Label>
              <Input value={phase5CharacterTemplate} onChange={(e) => setPhase5CharacterTemplate(e.target.value)} placeholder="Tidus (style only)" />
            </div>

            <div className="space-y-2">
              <Label>Character Notes</Label>
              <Textarea value={phase5CharacterNotes} onChange={(e) => setPhase5CharacterNotes(e.target.value)} placeholder="Short punchy lines, playful confidence, upbeat." />
            </div>
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <Label>Advanced Prompt Filters (1–5)</Label>
                <p className="text-xs text-muted-foreground">Strict extra rules applied to the system prompt.</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              <div className="rounded-lg border p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Filter 1</Label>
                  <Switch checked={phase5Filter1Enabled} onCheckedChange={setPhase5Filter1Enabled} />
                </div>
                <Textarea value={phase5Filter1} onChange={(e) => setPhase5Filter1(e.target.value)} placeholder="Example: Never mention sponsorships." />
              </div>

              <div className="rounded-lg border p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Filter 2</Label>
                  <Switch checked={phase5Filter2Enabled} onCheckedChange={setPhase5Filter2Enabled} />
                </div>
                <Textarea value={phase5Filter2} onChange={(e) => setPhase5Filter2(e.target.value)} placeholder="Example: Keep replies under 2 sentences." />
              </div>

              <div className="rounded-lg border p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Filter 3</Label>
                  <Switch checked={phase5Filter3Enabled} onCheckedChange={setPhase5Filter3Enabled} />
                </div>
                <Textarea value={phase5Filter3} onChange={(e) => setPhase5Filter3(e.target.value)} placeholder="Example: Avoid internet drama wording." />
              </div>

              <div className="rounded-lg border p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Filter 4</Label>
                  <Switch checked={phase5Filter4Enabled} onCheckedChange={setPhase5Filter4Enabled} />
                </div>
                <Textarea value={phase5Filter4} onChange={(e) => setPhase5Filter4(e.target.value)} placeholder="Example: Use simple words." />
              </div>

              <div className="rounded-lg border p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Filter 5</Label>
                  <Switch checked={phase5Filter5Enabled} onCheckedChange={setPhase5Filter5Enabled} />
                </div>
                <Textarea value={phase5Filter5} onChange={(e) => setPhase5Filter5(e.target.value)} placeholder="Example: Always end with a question." />
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3">
            <Button variant="outline" onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/settings"] })}>
              Reload
            </Button>
            <Button onClick={handleSaveAiSettings} data-testid="btn-save-phase5">
              Save Phase 5 Settings
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold">Custom Commands</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Create AI commands triggered by chat messages
          </p>
        </div>
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogTrigger asChild>
            <Button data-testid="button-create-command">
              <PlusIcon className="h-4 w-4 mr-2" />
              New Command
            </Button>
          </DialogTrigger>
          <DialogContent data-testid="dialog-create-command">
            <DialogHeader>
              <DialogTitle>Create AI Command</DialogTitle>
              <DialogDescription>
                Add a new command that triggers AI responses in your chat
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="trigger">Trigger (e.g., !help)</Label>
                <Input
                  id="trigger"
                  value={trigger}
                  onChange={(e) => setTrigger(e.target.value)}
                  placeholder="!mycommand"
                  data-testid="input-trigger"
                />
              </div>
              <div>
                <Label htmlFor="prompt">AI Prompt</Label>
                <Textarea
                  id="prompt"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Describe what the AI should do..."
                  rows={3}
                  data-testid="input-prompt"
                />
              </div>
              <div>
                <Label htmlFor="responseType">Response Type</Label>
                <Select value={responseType} onValueChange={setResponseType}>
                  <SelectTrigger id="responseType" data-testid="select-response-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="direct">Direct Response</SelectItem>
                    <SelectItem value="analysis">Analysis</SelectItem>
                    <SelectItem value="generate">Generate Content</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setDialogOpen(false)} data-testid="button-cancel">
                Cancel
              </Button>
              <Button
                onClick={handleCreateCommand}
                disabled={createCommandMutation.isPending}
                data-testid="button-save-command"
              >
                {createCommandMutation.isPending ? "Creating..." : "Create Command"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      <Card data-testid="card-commands">
        <CardHeader>
          <CardTitle className="text-lg font-semibold">Active Commands</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-muted animate-pulse rounded-md" />
              ))}
            </div>
          ) : commands.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <p className="text-sm text-muted-foreground">No commands configured yet</p>
              <p className="text-xs text-muted-foreground mt-1">
                Create your first AI command to get started
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {commands.map((command) => (
                <div
                  key={command.id}
                  className="flex items-center justify-between p-4 rounded-md bg-card border border-card-border hover-elevate"
                  data-testid={`command-${command.id}`}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3 flex-wrap">
                      <Badge variant="outline" className="font-mono" data-testid={`command-trigger-${command.id}`}>
                        {command.trigger}
                      </Badge>
                      <Badge variant="secondary" data-testid={`command-type-${command.id}`}>
                        {command.responseType}
                      </Badge>
                      {command.usageCount > 0 && (
                        <span className="text-xs text-muted-foreground">
                          Used {command.usageCount} times
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                      {command.prompt}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 ml-4">
                    <Switch
                      checked={command.enabled}
                      onCheckedChange={(enabled) =>
                        toggleCommandMutation.mutate({ id: command.id, enabled })
                      }
                      data-testid={`switch-enabled-${command.id}`}
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => deleteCommandMutation.mutate(command.id)}
                      data-testid={`button-delete-${command.id}`}
                    >
                      <TrashIcon className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
