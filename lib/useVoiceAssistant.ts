"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ConversationMessage,
  AssistantReply,
  generateAssistantReply,
} from "./generateAssistantReply";

type RecognitionInstance = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onsoundstart: (() => void) | null;
  onsoundend: (() => void) | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: unknown) => void) | null;
  onresult: ((event: any) => void) | null;
};

type RecognitionConstructor = new () => RecognitionInstance;

declare global {
  interface Window {
    webkitSpeechRecognition?: RecognitionConstructor;
  }
}

interface UseVoiceAssistantState {
  messages: ConversationMessage[];
  transcript: string;
  listening: boolean;
  speaking: boolean;
  recognitionSupported: boolean;
  startListening: () => void;
  stopListening: () => void;
  sendMessage: (content: string) => void;
  reset: () => void;
}

const INITIAL_ASSISTANT_MESSAGE = "Hey there. I'm ready whenever you want to think out loud.";

function getRecognitionConstructor(): RecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  // @ts-ignore
  const ctor: RecognitionConstructor | undefined =
    (window as any).SpeechRecognition || window.webkitSpeechRecognition;
  return ctor ?? null;
}

export function useVoiceAssistant(): UseVoiceAssistantState {
  const [messages, setMessages] = useState<ConversationMessage[]>([
    {
      role: "assistant",
      content: INITIAL_ASSISTANT_MESSAGE,
      timestamp: Date.now(),
    },
  ]);
  const [memory, setMemory] = useState<AssistantReply["memory"]>({});
  const memoryRef = useRef<AssistantReply["memory"]>(memory);
  const [transcript, setTranscript] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const recognitionRef = useRef<RecognitionInstance | null>(null);
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null);

  const recognitionSupported = useMemo(() => {
    if (typeof window === "undefined") return false;
    return !!getRecognitionConstructor();
  }, []);

  const pickVoice = useCallback(() => {
    if (typeof window === "undefined") return null;
    if (!window.speechSynthesis) return null;
    const voices = window.speechSynthesis.getVoices();
    if (!voices || voices.length === 0) return null;
    const preferred = voices.find((v) => /samantha|serena|victoria|aria/i.test(v.name));
    if (preferred) return preferred;
    const calmFemale = voices.find((v) => /female|woman|f/i.test(v.name));
    if (calmFemale) return calmFemale;
    return voices[0];
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (typeof window === "undefined") return;
      const synthesis = window.speechSynthesis;
      if (!synthesis) return;

      synthesis.cancel();

      const utterance = new SpeechSynthesisUtterance(text);
      const selectedVoice = voice ?? pickVoice();
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
      utterance.rate = 0.95;
      utterance.pitch = 1;
      utterance.volume = 1;

      utterance.onstart = () => {
        setSpeaking(true);
      };
      utterance.onend = () => {
        setSpeaking(false);
      };
      synthesis.speak(utterance);
    },
    [pickVoice, voice],
  );

  const stopSpeaking = useCallback(() => {
    if (typeof window === "undefined") return;
    const synthesis = window.speechSynthesis;
    if (!synthesis) return;
    synthesis.cancel();
    setSpeaking(false);
  }, []);

  const ensureRecognition = useCallback(() => {
    if (recognitionRef.current) return recognitionRef.current;
    const Ctor = getRecognitionConstructor();
    if (!Ctor) return null;
    const instance = new Ctor();
    instance.lang = "en-US";
    instance.continuous = false;
    instance.interimResults = true;
    recognitionRef.current = instance;
    return instance;
  }, []);

  const stopListening = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    recognition.stop();
    setListening(false);
  }, []);

  const sendMessage = useCallback(
    (content: string) => {
      const trimmed = content.trim();
      if (!trimmed) return;
      stopSpeaking();
      setMessages((prev) => [
        ...prev,
        {
          role: "user",
          content: trimmed,
          timestamp: Date.now(),
        },
      ]);
      setTranscript("");
      setTimeout(() => {
        setMessages((prev) => {
          const reply = generateAssistantReply(prev, memoryRef.current, trimmed);
          setMemory(reply.memory);
          memoryRef.current = reply.memory;
          const assistantMessage = reply.question
            ? `${reply.message} ${reply.question}`
            : reply.message;
          const assistantEntry: ConversationMessage = {
            role: "assistant",
            content: assistantMessage,
            timestamp: Date.now(),
          };
          const nextMessages: ConversationMessage[] = [...prev, assistantEntry];
          speak(assistantMessage);
          return nextMessages;
        });
      }, 120);
    },
    [memory, speak, stopSpeaking],
  );

  const startListening = useCallback(() => {
    const recognition = ensureRecognition();
    if (!recognition) return;
    stopSpeaking();
    try {
      recognition.onresult = (event) => {
        let interim = "";
        let final = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result[0].transcript.trim();
          if (result.isFinal) {
            final = `${final} ${text}`.trim();
          } else {
            interim = `${interim} ${text}`.trim();
          }
        }
        setTranscript(final || interim);
        if (final) {
          stopListening();
          sendMessage(final);
        }
      };
      recognition.onerror = () => {
        setListening(false);
      };
      recognition.onend = () => {
        setListening(false);
      };
      recognition.start();
      setListening(true);
    } catch (error) {
      setListening(false);
    }
  }, [ensureRecognition, sendMessage, stopListening, stopSpeaking]);

  const reset = useCallback(() => {
    stopSpeaking();
    stopListening();
    setMessages([
      {
        role: "assistant",
        content: INITIAL_ASSISTANT_MESSAGE,
        timestamp: Date.now(),
      },
    ]);
    const freshMemory: AssistantReply["memory"] = {};
    setMemory(freshMemory);
    memoryRef.current = freshMemory;
    setTranscript("");
  }, [stopListening, stopSpeaking]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!window.speechSynthesis) return;
    const updateVoice = () => {
      const selected = pickVoice();
      setVoice(selected ?? null);
    };
    window.speechSynthesis.addEventListener("voiceschanged", updateVoice);
    updateVoice();
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", updateVoice);
    };
  }, [pickVoice]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopListening();
    };
  }, [stopListening, stopSpeaking]);

  return {
    messages,
    transcript,
    listening,
    speaking,
    recognitionSupported,
    startListening,
    stopListening,
    sendMessage,
    reset,
  };
}
