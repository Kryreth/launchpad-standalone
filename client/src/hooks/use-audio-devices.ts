import { useCallback, useEffect, useState } from "react";

export interface AudioDeviceInfo {
  deviceId: string;
  kind: "audioinput" | "audiooutput";
  label: string;
}

interface UseAudioDevicesResult {
  inputs: AudioDeviceInfo[];
  outputs: AudioDeviceInfo[];
  selectedInputId: string | null;
  selectedOutputId: string | null;
  loading: boolean;
  error: string | null;
  refreshDevices: () => Promise<void>;
  setSelectedInputId: (id: string) => void;
  setSelectedOutputId: (id: string) => void;
  requestMicrophoneAccess: () => Promise<boolean>;
}

const INPUT_KEY = "streamdachi.audioInputDeviceId";
const OUTPUT_KEY = "streamdachi.audioOutputDeviceId";

export function useAudioDevices(): UseAudioDevicesResult {
  const [inputs, setInputs] = useState<AudioDeviceInfo[]>([]);
  const [outputs, setOutputs] = useState<AudioDeviceInfo[]>([]);
  const [selectedInputId, setSelectedInputIdState] = useState<string | null>(null);
  const [selectedOutputId, setSelectedOutputIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFromStorage = useCallback(() => {
    if (typeof window === "undefined") return;
    try {
      const storedInput = window.localStorage.getItem(INPUT_KEY);
      const storedOutput = window.localStorage.getItem(OUTPUT_KEY);
      if (storedInput) setSelectedInputIdState(storedInput);
      if (storedOutput) setSelectedOutputIdState(storedOutput);
    } catch {
      // ignore storage errors
    }
  }, []);

  const saveInputToStorage = useCallback((id: string | null) => {
    if (typeof window === "undefined") return;
    try {
      if (id) {
        window.localStorage.setItem(INPUT_KEY, id);
      } else {
        window.localStorage.removeItem(INPUT_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const saveOutputToStorage = useCallback((id: string | null) => {
    if (typeof window === "undefined") return;
    try {
      if (id) {
        window.localStorage.setItem(OUTPUT_KEY, id);
      } else {
        window.localStorage.removeItem(OUTPUT_KEY);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const refreshDevices = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
      setError("Audio devices are not available in this environment.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const audioInputs: AudioDeviceInfo[] = [];
      const audioOutputs: AudioDeviceInfo[] = [];

      for (const d of devices) {
        if (d.kind === "audioinput") {
          audioInputs.push({
            deviceId: d.deviceId,
            kind: "audioinput",
            label: d.label || "Microphone",
          });
        } else if (d.kind === "audiooutput") {
          audioOutputs.push({
            deviceId: d.deviceId,
            kind: "audiooutput",
            label: d.label || "Speaker / Headset",
          });
        }
      }

      setInputs(audioInputs);
      setOutputs(audioOutputs);

      // Apply defaults if nothing selected yet
      if (!selectedInputId && audioInputs.length > 0) {
        const id =
          audioInputs.find((d) => d.deviceId === "default")?.deviceId ??
          audioInputs[0].deviceId;
        setSelectedInputIdState(id);
        saveInputToStorage(id);
      }

      if (!selectedOutputId && audioOutputs.length > 0) {
        const id =
          audioOutputs.find((d) => d.deviceId === "default")?.deviceId ??
          audioOutputs[0].deviceId;
        setSelectedOutputIdState(id);
        saveOutputToStorage(id);
      }
    } catch (err: any) {
      console.error("Failed to enumerate audio devices:", err);
      setError("Failed to enumerate audio devices.");
    } finally {
      setLoading(false);
    }
  }, [selectedInputId, selectedOutputId, saveInputToStorage, saveOutputToStorage]);

  useEffect(() => {
    loadFromStorage();

    if (typeof navigator !== "undefined" && navigator.mediaDevices) {
      refreshDevices();

      const handleChange = () => {
        refreshDevices();
      };

      navigator.mediaDevices.addEventListener?.("devicechange", handleChange);

      return () => {
        navigator.mediaDevices.removeEventListener?.("devicechange", handleChange);
      };
    }
  }, [loadFromStorage, refreshDevices]);

  const setSelectedInputId = (id: string) => {
    setSelectedInputIdState(id);
    saveInputToStorage(id || null);
  };

  const setSelectedOutputId = (id: string) => {
    setSelectedOutputIdState(id);
    saveOutputToStorage(id || null);
  };

  const requestMicrophoneAccess = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setError("Microphone is not available in this environment.");
      return false;
    }

    try {
      const constraints: MediaStreamConstraints = {
        audio: selectedInputId ? { deviceId: { exact: selectedInputId } } : true,
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      // We immediately stop all tracks; we just needed to trigger the permission prompt.
      stream.getTracks().forEach((track) => track.stop());

      // Once permission is granted, labels will be populated on enumerateDevices
      await refreshDevices();
      return true;
    } catch (err: any) {
      console.error("Error requesting microphone access:", err);
      setError("Microphone access was denied or failed.");
      return false;
    }
  }, [selectedInputId, refreshDevices]);

  return {
    inputs,
    outputs,
    selectedInputId,
    selectedOutputId,
    loading,
    error,
    refreshDevices,
    setSelectedInputId,
    setSelectedOutputId,
    requestMicrophoneAccess,
  };
}
