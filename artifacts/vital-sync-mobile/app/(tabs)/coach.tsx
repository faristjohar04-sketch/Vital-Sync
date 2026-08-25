import React, { useState, useRef, useEffect, useCallback } from "react";
import {
  View, Text, TextInput, Pressable, ScrollView,
  StyleSheet, ActivityIndicator, Platform,
  KeyboardAvoidingView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import { useAuth } from "@clerk/expo";
import { useColors } from "@/hooks/useColors";
import { MissionNudgeBanner } from "@/components/MissionNudgeBanner";
import { trackAnalyticsEvent } from "@workspace/api-client-react";

const API_BASE = process.env.EXPO_PUBLIC_DOMAIN
  ? `https://${process.env.EXPO_PUBLIC_DOMAIN}`
  : "";

const QUICK_PROMPTS = [
  "What's holding me back?",
  "Give me a weekly plan",
  "How's my streak looking?",
  "What should I fix first?",
  "Analyze my progress",
];

type Message = { role: "user" | "coach"; content: string };

export default function CoachScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : insets.bottom;
  const { getToken } = useAuth();

  const [messages, setMessages] = useState<Message[]>([
    { role: "coach", content: "VIPER ONLINE. Operative, I have your full dossier loaded. What do you need?" },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [briefLoading, setBriefLoading] = useState(true);
  const scrollRef = useRef<ScrollView>(null);

  const s = makeStyles(colors);

  useEffect(() => {
    void trackAnalyticsEvent("coach_viewed", { isPro: true }, { platform: "mobile", screen: "coach" });
    let mounted = true;
    async function loadBrief() {
      try {
        const token = await getToken();
        const res = await fetch(`${API_BASE}/api/coach/brief`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const data = await res.json();
        if (mounted && data.brief) {
          setMessages([{ role: "coach", content: data.brief }]);
        }
      } catch {}
      if (mounted) setBriefLoading(false);
    }
    loadBrief();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  }, [messages, loading]);

  const sendMessage = useCallback(async (text?: string) => {
    const content = (text ?? input).trim();
    if (!content || loading) return;
    const userMsg: Message = { role: "user", content };
    const nextMsgs = [...messages, userMsg];
    setMessages(nextMsgs);
    setInput("");
    setLoading(true);
    try {
      const token = await getToken();
      const conversationHistory = nextMsgs.map(m => ({
        role: m.role === "coach" ? "assistant" : "user",
        content: m.content,
      }));
      const res = await fetch(`${API_BASE}/api/coach/message`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message: content, conversationHistory }),
      });
      const data = await res.json();
      setMessages(prev => [...prev, { role: "coach", content: data.reply ?? "Signal lost. Retry, operative." }]);
      void trackAnalyticsEvent("coach_message_sent", { isPro: true }, { platform: "mobile", screen: "coach" });
    } catch {
      setMessages(prev => [...prev, { role: "coach", content: "Signal lost. Check your connection and retry, operative." }]);
    } finally {
      setLoading(false);
    }
  }, [messages, input, loading, getToken]);

  return (
    <KeyboardAvoidingView
      style={[s.container]}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      {/* Header */}
      <View style={[s.header, { paddingTop: topPad + 16 }]}>
        <View>
          <Text style={s.headerLabel}>AI PERFORMANCE COMMANDER</Text>
          <Text style={s.headerTitle}>VIPER Command</Text>
        </View>
        <View style={s.liveIndicator}>
          <View style={s.liveDot} />
          <Text style={s.liveText}>LIVE</Text>
        </View>
      </View>

      {/* Quick prompts */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={s.quickPrompts}
        style={s.quickPromptsScroll}
      >
        {QUICK_PROMPTS.map(p => (
          <Pressable
            key={p}
            style={s.promptPill}
            onPress={() => sendMessage(p)}
            disabled={loading || briefLoading}
          >
            <Text style={s.promptPillText}>{p}</Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Mission nudge — visible when today's mission is still pending */}
      <MissionNudgeBanner />

      {/* Messages */}
      <ScrollView
        ref={scrollRef}
        style={s.messages}
        contentContainerStyle={s.messagesContent}
        showsVerticalScrollIndicator={false}
      >
        {briefLoading ? (
          <View style={s.briefLoading}>
            <ActivityIndicator color={colors.primary} />
            <Text style={s.briefLoadingText}>VIPER LOADING DOSSIER...</Text>
          </View>
        ) : (
          messages.map((msg, i) => (
            <View
              key={i}
              style={[s.messageRow, msg.role === "user" ? s.userRow : s.coachRow]}
            >
              <View style={[s.avatar, msg.role === "coach" ? s.coachAvatar : s.userAvatar]}>
                {msg.role === "coach"
                  ? <Feather name="cpu" size={14} color={colors.primary} />
                  : <View style={s.userAvatarDot} />
                }
              </View>
              <View style={[s.bubble, msg.role === "coach" ? s.coachBubble : s.userBubble]}>
                <Text style={[s.bubbleText, msg.role === "coach" && s.coachBubbleText]}>
                  {msg.content}
                </Text>
              </View>
            </View>
          ))
        )}

        {loading && (
          <View style={[s.messageRow, s.coachRow]}>
            <View style={[s.avatar, s.coachAvatar]}>
              <Feather name="cpu" size={14} color={colors.primary} />
            </View>
            <View style={[s.bubble, s.coachBubble, s.typingBubble]}>
              <View style={s.typingDots}>
                <View style={[s.dot, s.dot1]} />
                <View style={[s.dot, s.dot2]} />
                <View style={[s.dot, s.dot3]} />
              </View>
            </View>
          </View>
        )}
      </ScrollView>

      {/* Input */}
      <View style={[s.inputBar, { paddingBottom: Math.max(botPad, 16) }]}>
        <View style={s.inputRow}>
          <TextInput
            style={s.input}
            value={input}
            onChangeText={setInput}
            placeholder="Report to VIPER..."
            placeholderTextColor={colors.mutedForeground}
            onSubmitEditing={() => sendMessage()}
            returnKeyType="send"
            editable={!loading && !briefLoading}
            multiline={false}
          />
          <Pressable
            style={[s.sendBtn, { backgroundColor: colors.primary }, (!input.trim() || loading) && s.sendBtnDisabled]}
            onPress={() => sendMessage()}
            disabled={!input.trim() || loading}
          >
            {loading
              ? <ActivityIndicator size="small" color={colors.background} />
              : <Feather name="send" size={16} color={colors.background} />
            }
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function makeStyles(colors: ReturnType<typeof useColors>) {
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingHorizontal: 20, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
    headerLabel: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 4, marginBottom: 4 },
    headerTitle: { fontFamily: "Inter_700Bold", fontSize: 28, color: colors.foreground, letterSpacing: 2, textTransform: "uppercase" },
    liveIndicator: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: `${colors.primary}1a`, borderWidth: 1, borderColor: `${colors.primary}4d`, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7 },
    liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
    liveText: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.primary, letterSpacing: 2 },
    quickPromptsScroll: { flexShrink: 0, maxHeight: 48, borderBottomWidth: 1, borderBottomColor: colors.border },
    quickPrompts: { paddingHorizontal: 20, gap: 8, alignItems: "center", paddingVertical: 10 },
    promptPill: { borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 6, backgroundColor: colors.card },
    promptPillText: { fontFamily: "Inter_700Bold", fontSize: 10, color: colors.mutedForeground, letterSpacing: 1 },
    messages: { flex: 1 },
    messagesContent: { padding: 20, gap: 16, paddingBottom: 8 },
    briefLoading: { flex: 1, alignItems: "center", justifyContent: "center", paddingTop: 40, gap: 12 },
    briefLoadingText: { fontFamily: "Inter_700Bold", fontSize: 9, color: colors.mutedForeground, letterSpacing: 3 },
    messageRow: { flexDirection: "row", gap: 10, maxWidth: "90%" },
    coachRow: { alignSelf: "flex-start" },
    userRow: { alignSelf: "flex-end", flexDirection: "row-reverse" },
    avatar: { width: 34, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center", borderWidth: 1, flexShrink: 0 },
    coachAvatar: { backgroundColor: `${colors.primary}33`, borderColor: `${colors.primary}66` },
    userAvatar: { backgroundColor: colors.card, borderColor: colors.border },
    userAvatarDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.mutedForeground },
    bubble: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, maxWidth: "85%" },
    coachBubble: { backgroundColor: colors.background, borderWidth: 1, borderColor: `${colors.primary}33`, borderTopLeftRadius: 2 },
    userBubble: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderTopRightRadius: 2 },
    bubbleText: { fontFamily: "Inter_400Regular", fontSize: 14, color: colors.foreground, lineHeight: 22 },
    coachBubbleText: { fontFamily: "Inter_700Bold", fontSize: 11, letterSpacing: 1, textTransform: "uppercase", lineHeight: 19 },
    typingBubble: { paddingVertical: 16 },
    typingDots: { flexDirection: "row", gap: 5, alignItems: "center" },
    dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.primary },
    dot1: {},
    dot2: { opacity: 0.6 },
    dot3: { opacity: 0.3 },
    inputBar: { paddingHorizontal: 20, paddingTop: 10, backgroundColor: colors.background, borderTopWidth: 1, borderTopColor: colors.border },
    inputRow: { flexDirection: "row", gap: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 16, padding: 8 },
    input: { flex: 1, paddingHorizontal: 10, paddingVertical: 6, color: colors.foreground, fontFamily: "Inter_400Regular", fontSize: 14, minHeight: 36 },
    sendBtn: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
    sendBtnDisabled: { opacity: 0.4 },
  });
}
