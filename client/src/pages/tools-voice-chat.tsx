import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useVoiceRecognition } from "@/hooks/use-voice-recognition";
import { useTextToSpeech } from "@/hooks/use-text-to-speech";
import { Mic, MicOff, Volume2, VolumeX } from "lucide-react";

export default function ToolsVoiceChat() {
  const { toast } = useToast();
  const [aiVoiceEnabled, setAiVoiceEnabled] = useState(true);

  const {
    isListening,
    transcript,
    enhancedText,
    startListening,
    stopListening,
    resetTranscript,
    isSupported,
    isEnhancing,
  } = useVoiceRecognition({
    autoEnhance: true,
    continuous: true,
    onError: (error) => {
      toast({
        title: "Voice error",
        description: error,
        variant: "destructive",
      });
    },
  });

  const tts = useTextToSpeech();
  const [lastEnhanced, setLastEnhanced] = useState("");

  // Speak AI responses when they change (if voice replies are enabled)
  useEffect(() => {
    const text = enhancedText?.trim();
    if (!text) return;
    setLastEnhanced(text);

    if (aiVoiceEnabled && tts.isSupported) {
      try {
        tts.speak(text);
      } catch (e) {
        console.error("Failed to play TTS:", e);
      }
    }
  }, [enhancedText, aiVoiceEnabled, tts]);

  const handleToggleListening = () => {
    if (!isSupported) {
      toast({
        title: "Voice not supported",
        description: "Your browser does not support microphone capture.",
        variant: "destructive",
      });
      return;
    }

    if (isListening) {
      stopListening();
    } else {
      resetTranscript();
      setLastEnhanced("");
      startListening();
    }
  };

  const handleClear = () => {
    resetTranscript();
    setLastEnhanced("");
  };

  return (
    <div className="container mx-auto max-w-5xl py-8">
      <Card className="border border-border/60 bg-background/80 shadow-lg">
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div>
              <CardTitle className="flex items-center gap-2 text-xl">
                <span>Voice Chat with StreamDachi AI</span>
                <Badge variant="outline" className="text-xs">
                  Experimental
                </Badge>
              </CardTitle>
              <CardDescription>
                Talk using your microphone and let StreamDachi rephrase or respond in real-time.
              </CardDescription>
            </div>
            <div className="flex flex-col items-end gap-2">
              <Button
                onClick={handleToggleListening}
                variant={isListening ? "destructive" : "default"}
                className="flex items-center gap-2"
              >
                {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                <span>{isListening ? "Stop Listening" : "Start Listening"}</span>
              </Button>
              <Button variant="outline" size="sm" onClick={handleClear}>
                Clear
              </Button>
            </div>
          </div>

          {!isSupported && (
            <p className="mt-3 text-sm text-destructive">
              Your browser does not support the Web Audio / MediaRecorder APIs needed for live voice chat.
            </p>
          )}
        </CardHeader>

        <CardContent className="space-y-6">
          <div className="flex flex-wrap items-center gap-4">
            <Badge variant={isListening ? "default" : "outline"}>
              {isListening ? "Listening…" : "Idle"}
            </Badge>
            <Badge variant={isEnhancing ? "default" : "outline"}>
              {isEnhancing ? "Processing with AI…" : "Waiting for speech"}
            </Badge>

            <div className="ml-auto flex items-center gap-2">
              <Label htmlFor="ai-voice" className="flex items-center gap-2 text-xs sm:text-sm">
                {aiVoiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                <span>AI Voice Replies</span>
              </Label>
              <Switch
                id="ai-voice"
                checked={aiVoiceEnabled}
                onCheckedChange={(checked) => setAiVoiceEnabled(checked)}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-sm font-medium">Your speech (live transcript)</Label>
              <ScrollArea className="h-64 rounded-md border border-border bg-muted/40 p-3">
                <Textarea
                  value={transcript}
                  readOnly
                  className="min-h-[14rem] resize-none border-none bg-transparent p-0 text-sm"
                  placeholder="Start voice capture to see your speech transcribed here…"
                />
              </ScrollArea>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-medium">StreamDachi AI response</Label>
              <ScrollArea className="h-64 rounded-md border border-border bg-muted/40 p-3">
                <Textarea
                  value={lastEnhanced}
                  readOnly
                  className="min-h-[14rem] resize-none border-none bg-transparent p-0 text-sm"
                  placeholder="Once you speak, StreamDachi will rephrase or respond here…"
                />
              </ScrollArea>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
