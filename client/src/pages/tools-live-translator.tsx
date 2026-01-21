import { useEffect, useRef, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

type LanguageCode =
  | "en"
  | "es"
  | "fr"
  | "de"
  | "it"
  | "pt"
  | "ja"
  | "ko"
  | "zh";

interface TranslatorDirectionState {
  enabled: boolean;
  sourceLanguage: LanguageCode;
  targetLanguage: LanguageCode;
  lastHeardText: string;
  lastTranslatedText: string;
  isRunning: boolean;
}

interface DiscordVoiceParticipant {
  id: string;
  username: string;
  displayName: string;
  isSelf: boolean;
}

interface DiscordVoiceSessionResponse {
  connected: boolean;
  guildId: string | null;
  voiceChannelId: string | null;
  participants: DiscordVoiceParticipant[];
  translatorEnabledUserIds?: string[];
}

const LANGUAGE_LABELS: { code: LanguageCode; label: string }[] = [
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "it", label: "Italian" },
  { code: "pt", label: "Portuguese" },
  { code: "ja", label: "Japanese" },
  { code: "ko", label: "Korean" },
  { code: "zh", label: "Chinese" },
];

async function captureAudioForMs(durationMs: number): Promise<Blob> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error("Microphone access is not supported in this environment.");
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mediaRecorder = new MediaRecorder(stream);
  const chunks: BlobPart[] = [];

  return new Promise((resolve, reject) => {
    mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        chunks.push(event.data);
      }
    };

    mediaRecorder.onerror = (event) => {
      stream.getTracks().forEach((t) => t.stop());
      const anyEvent = event as unknown as { error?: Error };
      reject(anyEvent.error || new Error("MediaRecorder error"));
    };

    mediaRecorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: "audio/webm" });
      resolve(blob);
    };

    mediaRecorder.start();

    setTimeout(() => {
      if (mediaRecorder.state !== "inactive") {
        mediaRecorder.stop();
      }
    }, durationMs);
  });
}

async function transcribeAudioBlob(blob: Blob): Promise<string> {
  const formData = new FormData();
  formData.append("audio", blob, "input.webm");

  const response = await fetch("/api/voice/transcribe", {
    method: "POST",
    body: formData,
  });

  if (!response.ok) {
    let errorMessage = "Failed to transcribe audio";
    try {
      const errorBody = await response.json();
      if (errorBody?.error) errorMessage = errorBody.error;
    } catch {
      // ignore JSON parse errors
    }
    throw new Error(errorMessage);
  }

  const data = (await response.json()) as { text?: string };
  return data.text || "";
}

async function translateTextViaApi(
  text: string,
  sourceLanguage: LanguageCode,
  targetLanguage: LanguageCode
): Promise<string> {
  const response = await fetch("/api/live-translator/translate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      text,
      sourceLanguage,
      targetLanguage,
    }),
  });

  if (!response.ok) {
    let errorMessage = "Failed to translate text";
    try {
      const errorBody = await response.json();
      if (errorBody?.error) errorMessage = errorBody.error;
    } catch {
      // ignore
    }
    throw new Error(errorMessage);
  }

  const data = (await response.json()) as { translatedText?: string };
  return data.translatedText || "";
}

function speakText(text: string, language: LanguageCode) {
  if (typeof window === "undefined" || !(window as any).speechSynthesis) {
    return;
  }

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language;
  (window as any).speechSynthesis.speak(utterance);
}

export default function ToolsLiveTranslator() {
  const { toast } = useToast();

  const [friendName, setFriendName] = useState<string>("");

  const [listener, setListener] = useState<TranslatorDirectionState>({
    enabled: false,
    sourceLanguage: "es",
    targetLanguage: "en",
    lastHeardText: "",
    lastTranslatedText: "",
    isRunning: false,
  });

  const [speaker, setSpeaker] = useState<TranslatorDirectionState>({
    enabled: false,
    sourceLanguage: "en",
    targetLanguage: "es",
    lastHeardText: "",
    lastTranslatedText: "",
    isRunning: false,
  });

  const [voiceConnected, setVoiceConnected] = useState<boolean>(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [participants, setParticipants] = useState<DiscordVoiceParticipant[]>([]);
  const [translatorEnabledUserIds, setTranslatorEnabledUserIds] = useState<string[]>([]);

  const previousParticipantIdsRef = useRef<string[]>([]);

  // Poll Discord voice session every 3 seconds for near real-time updates
  useEffect(() => {
    let isMounted = true;

    async function fetchSession() {
      try {
        const response = await fetch("/api/discord/voice-session");
        if (!response.ok) {
          throw new Error("Failed to fetch Discord voice session");
        }
        const data = (await response.json()) as DiscordVoiceSessionResponse;

        if (!isMounted) return;

        setVoiceConnected(data.connected);
        setVoiceError(null);

        const newParticipants = data.participants || [];
        const prevIds = previousParticipantIdsRef.current;
        const newIds = newParticipants.map((p) => p.id);

        // Detect joins
        const joined = newParticipants.filter((p) => !prevIds.includes(p.id));
        const left = prevIds.filter((id) => !newIds.includes(id));

        if (joined.length > 0) {
          joined.forEach((p) => {
            toast({
              title: "Friend joined voice",
              description: `${p.displayName} joined the Discord voice channel.`,
            });
          });
        }

        if (left.length > 0) {
          left.forEach((id) => {
            const name = prevIds.includes(id)
              ? id
              : id;
            toast({
              title: "Friend left voice",
              description: `${name} left the Discord voice channel.`,
            });
          });
        }

        previousParticipantIdsRef.current = newIds;
        setParticipants(newParticipants);

        if (data.translatorEnabledUserIds) {
          setTranslatorEnabledUserIds(data.translatorEnabledUserIds);
        }
      } catch (error: any) {
        if (!isMounted) return;
        setVoiceConnected(false);
        setVoiceError(error?.message || "Failed to talk to Discord voice API");
      }
    }

    fetchSession();
    const interval = setInterval(fetchSession, 3000);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [toast]);

  async function runOneShotTranslation(direction: "listener" | "speaker") {
    const state = direction === "listener" ? listener : speaker;
    const setState = direction === "listener" ? setListener : setSpeaker;

    if (!state.enabled) {
      toast({
        title: "Translation disabled",
        description: "Turn this direction on with the switch first.",
        variant: "destructive",
      });
      return;
    }

    if (state.isRunning) {
      return;
    }

    try {
      setState((prev) => ({ ...prev, isRunning: true }));
      toast({
        title: "Listening",
        description: "Capturing about 5 seconds of audio...",
      });

      const audioBlob = await captureAudioForMs(5000);
      const heardText = await transcribeAudioBlob(audioBlob);

      if (!heardText.trim()) {
        toast({
          title: "Nothing heard",
          description: "No clear speech was detected in that sample.",
        });
        setState((prev) => ({
          ...prev,
          lastHeardText: "",
          lastTranslatedText: "",
          isRunning: false,
        }));
        return;
      }

      const translated = await translateTextViaApi(
        heardText,
        state.sourceLanguage,
        state.targetLanguage
      );

      setState((prev) => ({
        ...prev,
        lastHeardText: heardText,
        lastTranslatedText: translated,
        isRunning: false,
      }));

      speakText(translated, state.targetLanguage);

      toast({
        title: "Translation ready",
        description: "Original and translated text are shown below.",
      });
    } catch (error: any) {
      console.error("Live translator error:", error);
      toast({
        title: "Translator error",
        description: error?.message || "Something went wrong while translating.",
        variant: "destructive",
      });
      setState((prev) => ({ ...prev, isRunning: false }));
    }
  }

  function handleLanguageChange(
    direction: "listener" | "speaker",
    field: "sourceLanguage" | "targetLanguage",
    value: LanguageCode
  ) {
    const setState = direction === "listener" ? setListener : setSpeaker;
    setState((prev) => ({ ...prev, [field]: value }));
  }

  function handleToggleEnabled(direction: "listener" | "speaker", enabled: boolean) {
    const setState = direction === "listener" ? setListener : setSpeaker;
    setState((prev) => ({ ...prev, enabled }));
  }

  async function handleToggleTranslatorForUser(userId: string, enabled: boolean) {
    // Optimistic update
    setTranslatorEnabledUserIds((prev) => {
      const set = new Set(prev);
      if (enabled) set.add(userId);
      else set.delete(userId);
      return Array.from(set);
    });

    try {
      const response = await fetch("/api/discord/voice-session/translator", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ userId, enabled }),
      });

      if (!response.ok) {
        throw new Error("Failed to update translator state");
      }

      const data = (await response.json()) as { translatorEnabledUserIds?: string[] };
      if (data.translatorEnabledUserIds) {
        setTranslatorEnabledUserIds(data.translatorEnabledUserIds);
      }
    } catch (error: any) {
      toast({
        title: "Translator toggle failed",
        description: error?.message || "Could not update translator state for this friend.",
        variant: "destructive",
      });
    }
  }

  function isTranslatorEnabledForUser(userId: string): boolean {
    return translatorEnabledUserIds.includes(userId);
  }

  function handleSetFriendFromParticipant(p: DiscordVoiceParticipant) {
    setFriendName(p.displayName || p.username);

    // Enable both directions by default when picking a friend
    setListener((prev) => ({ ...prev, enabled: true }));
    setSpeaker((prev) => ({ ...prev, enabled: true }));

    toast({
      title: "Friend selected",
      description: `${p.displayName} is now linked to the Live Translator.`,
    });
  }

  return (
    <div className="p-6 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Live Translator (Discord Companion)</CardTitle>
          <CardDescription>
            Configure a two-way, speech-to-text-to-speech translator for you and a friend.
            This uses the StreamDachi voice pipeline plus your Groq AI key for translation.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="friendName">Active friend name</Label>
            <Input
              id="friendName"
              placeholder="This is just a label for this translation pair"
              value={friendName}
              onChange={(e) => setFriendName(e.target.value)}
            />
            <p className="text-sm text-muted-foreground">
              When you pick a friend from the Discord voice list below, this name will update and both
              translation directions will be enabled for that friend.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)]">
        <div className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Listener: Friend ➜ You</CardTitle>
                <CardDescription>
                  Capture what your friend says and hear it translated into your language.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label>Enable this direction</Label>
                    <p className="text-xs text-muted-foreground">
                      When enabled, a 5-second audio sample will be transcribed and translated.
                    </p>
                  </div>
                  <Switch
                    checked={listener.enabled}
                    onCheckedChange={(checked) => handleToggleEnabled("listener", checked)}
                  />
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Friend speaks (source language)</Label>
                    <Select
                      value={listener.sourceLanguage}
                      onValueChange={(value) =>
                        handleLanguageChange("listener", "sourceLanguage", value as LanguageCode)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LANGUAGE_LABELS.map((lang) => (
                          <SelectItem key={lang.code} value={lang.code}>
                            {lang.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>You hear (target language)</Label>
                    <Select
                      value={listener.targetLanguage}
                      onValueChange={(value) =>
                        handleLanguageChange("listener", "targetLanguage", value as LanguageCode)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LANGUAGE_LABELS.map((lang) => (
                          <SelectItem key={lang.code} value={lang.code}>
                            {lang.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button
                  disabled={listener.isRunning}
                  onClick={() => runOneShotTranslation("listener")}
                  className="w-full"
                >
                  {listener.isRunning ? "Listening & Translating..." : "Translate Friend ➜ You (5s sample)"}
                </Button>

                <div className="space-y-2">
                  <Label>Heard (friend&apos;s speech)</Label>
                  <Textarea
                    value={listener.lastHeardText}
                    readOnly
                    placeholder="Original speech will appear here after a sample."
                  />
                </div>
                <div className="space-y-2">
                  <Label>Translated for you</Label>
                  <Textarea
                    value={listener.lastTranslatedText}
                    readOnly
                    placeholder="Translated version will appear here."
                  />
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Speaker: You ➜ Friend</CardTitle>
                <CardDescription>
                  Speak in your language and send a translated voice back to your friend.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <Label>Enable this direction</Label>
                    <p className="text-xs text-muted-foreground">
                      When enabled, a 5-second audio sample will be transcribed and translated.
                    </p>
                  </div>
                  <Switch
                    checked={speaker.enabled}
                    onCheckedChange={(checked) => handleToggleEnabled("speaker", checked)}
                  />
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1">
                    <Label>You speak (source language)</Label>
                    <Select
                      value={speaker.sourceLanguage}
                      onValueChange={(value) =>
                        handleLanguageChange("speaker", "sourceLanguage", value as LanguageCode)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LANGUAGE_LABELS.map((lang) => (
                          <SelectItem key={lang.code} value={lang.code}>
                            {lang.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label>Friend hears (target language)</Label>
                    <Select
                      value={speaker.targetLanguage}
                      onValueChange={(value) =>
                        handleLanguageChange("speaker", "targetLanguage", value as LanguageCode)
                      }
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {LANGUAGE_LABELS.map((lang) => (
                          <SelectItem key={lang.code} value={lang.code}>
                            {lang.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <Button
                  disabled={speaker.isRunning}
                  onClick={() => runOneShotTranslation("speaker")}
                  className="w-full"
                >
                  {speaker.isRunning ? "Listening & Translating..." : "Translate You ➜ Friend (5s sample)"}
                </Button>

                <div className="space-y-2">
                  <Label>Heard (your speech)</Label>
                  <Textarea
                    value={speaker.lastHeardText}
                    readOnly
                    placeholder="Your original speech will appear here after a sample."
                  />
                </div>
                <div className="space-y-2">
                  <Label>Translated for your friend</Label>
                  <Textarea
                    value={speaker.lastTranslatedText}
                    readOnly
                    placeholder="Translated version will appear here."
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        <Card className="h-full">
          <CardHeader>
            <CardTitle>Discord Voice Session</CardTitle>
            <CardDescription>
              See who is currently in your configured Discord voice channel and toggle the Live Translator per friend.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  className={
                    "inline-flex h-2 w-2 rounded-full " +
                    (voiceConnected ? "bg-green-500" : "bg-red-500")
                  }
                />
                <span className="text-sm font-medium">
                  {voiceConnected ? "Bot connected to Discord" : "Bot not connected"}
                </span>
              </div>
              {voiceError && (
                <span className="text-xs text-red-500 max-w-[220px] text-right">
                  {voiceError}
                </span>
              )}
            </div>

            {participants.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No one is currently detected in the configured Discord voice channel.
                When friends join, they&apos;ll appear here in real time.
              </p>
            ) : (
              <div className="space-y-2">
                {participants.slice(0, 8).map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-lg border px-3 py-2 text-sm"
                  >
                    <div className="flex flex-col">
                      <div className="flex items-center gap-2">
                        <span className="font-medium">
                          {p.displayName || p.username}
                        </span>
                        {p.isSelf && <Badge variant="outline">You</Badge>}
                        {isTranslatorEnabledForUser(p.id) && (
                          <Badge variant="secondary">Translator On</Badge>
                        )}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        @{p.username}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleSetFriendFromParticipant(p)}
                      >
                        Set as friend
                      </Button>
                      <div className="flex items-center gap-1">
                        <Switch
                          checked={isTranslatorEnabledForUser(p.id)}
                          onCheckedChange={(checked) =>
                            handleToggleTranslatorForUser(p.id, checked)
                          }
                        />
                        <span className="text-xs text-muted-foreground">
                          Live Translator
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
                {participants.length > 8 && (
                  <p className="text-xs text-muted-foreground">
                    Showing first 8 participants. The Live Translator is designed for small groups.
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
