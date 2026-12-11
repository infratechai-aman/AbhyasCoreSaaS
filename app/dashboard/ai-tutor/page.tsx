"use client";

import { DashboardShell } from "@/components/layout/dashboard-shell";
import { BrainCircuit, MessageSquare, BookOpen, Send, Sparkles, Zap, ShieldAlert, Fingerprint, Lock, Crown, Loader2 } from "lucide-react";
import { usePremium } from "@/lib/hooks/usePremium";
import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { getAITutorHistory, saveAITutorChat } from "@/lib/firebase-service";
import { useAuth } from "@/lib/auth-context";
import { authenticatedFetch } from "@/lib/api";

export default function AITutorPage() {
  const { canUseAITutor, remainingAITokens, isPro, limits } = usePremium();
  const [messages, setMessages] = useState<Array<{role: string, content: string}>>([]);
  const [query, setQuery] = useState("");
  const [generating, setGenerating] = useState(false);
  const endOfChatRef = useRef<HTMLDivElement>(null);
  const { user, userData } = useAuth();
  const [chatHistory, setChatHistory] = useState<any[]>([]);

  useEffect(() => {
     if (user?.uid) {
       getAITutorHistory(user.uid).then(res => setChatHistory(res));
     }
  }, [user?.uid]);

  useEffect(() => {
     endOfChatRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, generating]);

  const handleSend = async (text: string) => {
     if (!text.trim() || !canUseAITutor || generating) return;
     const userMsg = { role: "user", content: text };
     // Capture current history BEFORE adding the new user message
     const history = [...messages];
     setMessages(prev => [...prev, userMsg]);
     setQuery("");
     setGenerating(true);

     let accumulated = "";
     try {
       const res = await authenticatedFetch("/api/ai/tutor", {
         method: "POST",
         headers: { "Content-Type": "application/json" },
         body: JSON.stringify({
           question: text,
           // Keep only the last 10 messages to save context memory/tokens
           history: history.slice(-10),
         })
       });

       if (!res.ok) {
         setMessages(prev => [...prev, { role: "assistant", content: "Error: Could not reach AI server. Did you set OPENAI_API_KEY?" }]);
         setGenerating(false);
         return;
       }

       // Add an empty assistant message that we'll fill token-by-token
       setMessages(prev => [...prev, { role: "assistant", content: "" }]);

       const reader = res.body?.getReader();
       const decoder = new TextDecoder();
       accumulated = "";

       if (reader) {
         while (true) {
           const { done, value } = await reader.read();
           if (done) break;

           const text = decoder.decode(value, { stream: true });
           // Parse SSE lines: each line is "data: <content>\n\n"
           const lines = text.split("\n").filter(line => line.startsWith("data: "));

           for (const line of lines) {
             const payload = line.slice(6); // Remove "data: " prefix
             if (payload === "[DONE]") break;

             try {
               const token = JSON.parse(payload);
               accumulated += token;
               // Update the last message (the assistant's) with the accumulated text
               const snapshot = accumulated;
               setMessages(prev => {
                 const updated = [...prev];
                 updated[updated.length - 1] = { role: "assistant", content: snapshot };
                 return updated;
               });
             } catch {
               // Skip malformed chunks
             }
           }
         }
       }
     } catch (e) {
       setMessages(prev => [...prev, { role: "assistant", content: "Network error occurred." }]);
     } finally {
       setGenerating(false);
       if (user?.uid && accumulated.trim()) {
          saveAITutorChat(user.uid, text.substring(0, 30) + "...", [...history, userMsg, { role: "assistant", content: accumulated }])
            .then(() => {
               getAITutorHistory(user.uid).then(res => setChatHistory(res));
            });
       }
     }
  };
  return (
    <DashboardShell>
      <div className="flex flex-col h-[calc(100dvh-56px-env(safe-area-inset-top,0px)-var(--tabbar-h)-env(safe-area-inset-bottom,0px)-24px)] md:h-auto md:min-h-full bg-[var(--app-bg)] md:bg-[#fafafc] px-3 pt-1 md:p-8 overflow-hidden md:overflow-y-auto">
        <div className="mb-0 sm:mb-4 md:mb-10 max-w-2xl shrink-0">
          <div className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-50 border border-violet-100 text-violet-700 text-[11px] font-bold tracking-[0.2em] uppercase mb-4 shadow-sm">
             <Fingerprint className="w-3.5 h-3.5" /> Generative AI Copilot
          </div>
          <h1 className="sr-only sm:not-sr-only text-[24px] md:text-[32px] font-display font-bold text-slate-900 tracking-tight leading-none mb-3">AI Copilot</h1>
          <p className="hidden sm:block text-slate-500 text-[13px] md:text-[14px]">
            Your personal 24/7 mentor. Paste complex questions, request alternative solutions, or ask for a custom revision map based on your weaknesses.
          </p>
        </div>

        {/* Token Usage Banner */}
        <div className={`rounded-2xl border px-3 py-2.5 md:p-4 mb-3 md:mb-6 flex items-center justify-between max-w-4xl shrink-0 ${canUseAITutor ? 'bg-violet-50 border-violet-200' : 'bg-red-50 border-red-200'}`}>
           <div className="flex items-center gap-3">
              <div className={`w-8 h-8 md:w-9 md:h-9 rounded-xl flex items-center justify-center ${canUseAITutor ? 'bg-violet-100 text-violet-600' : 'bg-red-100 text-red-600'}`}>
                {canUseAITutor ? <Sparkles className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              </div>
              <div>
                <div className={`text-[12px] md:text-[13px] font-bold ${canUseAITutor ? 'text-violet-900' : 'text-red-900'}`}>
                  {canUseAITutor
                    ? `${(remainingAITokens / 1000).toFixed(0)}k tokens remaining`
                    : 'Daily AI token limit reached'
                  }
                </div>
                <div className="text-[11px] md:text-[11px] text-slate-500 font-medium hidden sm:block">
                  {isPro ? 'Pro plan: 40k tokens/day' : 'Free plan: 10k tokens/day'}
                </div>
              </div>
           </div>
           <div className="flex items-center gap-3">
              {/* Progress bar */}
              <div className="hidden sm:block w-32 h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${canUseAITutor ? 'bg-violet-500' : 'bg-red-500'}`}
                  style={{ width: `${Math.min(100, ((limits.aiTokensPerDay - remainingAITokens) / limits.aiTokensPerDay) * 100)}%` }}
                />
              </div>
              {!canUseAITutor && !isPro && (
                <Link href="/dashboard?checkout=Pro%20Monthly&direct=1">
                  <button className="flex items-center gap-1.5 md:gap-2 px-3 md:px-4 py-1.5 md:py-2 bg-indigo-600 text-white rounded-lg md:rounded-xl text-[11px] md:text-[12px] font-bold hover:bg-indigo-700 transition-colors shadow-md">
                    <Crown className="w-3.5 h-3.5" /> Upgrade
                  </button>
                </Link>
              )}
           </div>
        </div>
        
        <div className="grid grid-cols-1 grid-rows-[minmax(0,1fr)] lg:grid-cols-[1.5fr_1fr] gap-4 md:gap-8 flex-1 min-h-0">
          
          {/* Main Chat Area */}
          <div className="bg-white rounded-[22px] md:rounded-[32px] border border-slate-200/60 md:p-2 shadow-[0_8px_32px_rgba(0,0,0,0.04)] flex flex-col h-full min-h-0 overflow-hidden">
             
             {/* Chat Header */}
             <div className="flex items-center justify-between px-4 py-3 md:px-6 md:py-4 border-b border-slate-100 bg-white/50 backdrop-blur-md z-10">
                <div className="flex items-center gap-3">
                   <div className="relative">
                     <div className="w-9 h-9 md:w-10 md:h-10 rounded-full bg-indigo-600 text-white flex items-center justify-center relative">
                        <BrainCircuit className="w-5 h-5" />
                     </div>
                   </div>
                   <div>
                      <h3 className="font-bold text-slate-900 leading-tight">AbhyasCore Engine</h3>
                      <span className="flex items-center gap-1.5 text-[12px] text-emerald-600 font-medium">
                         <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full" /> Online
                      </span>
                   </div>
                </div>
                <div className="hidden sm:flex gap-2">
                   <span className="px-3 py-1 bg-slate-50 border border-slate-200 text-slate-500 text-[11px] uppercase font-bold tracking-wider rounded-lg">Model: OpenAI</span>
                </div>
             </div>
             
             {/* Chat Canvas */}
             <div className="flex-1 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-slate-50 via-white to-white p-3 md:p-6 flex flex-col relative overflow-y-auto overscroll-contain custom-scrollbar">
                 <div className="absolute inset-0 bg-[url('/noise.svg')] opacity-[0.03] mix-blend-overlay pointer-events-none" />
                 
                 {messages.length === 0 ? (
                   <div className="flex flex-col items-center justify-center text-center h-full my-auto z-10 w-full relative">
                       <div className="w-14 h-14 md:w-16 md:h-16 bg-white border border-slate-200 shadow-lg shadow-indigo-500/10 rounded-2xl flex items-center justify-center text-indigo-600 mb-4">
                          <MessageSquare className="w-7 h-7 md:w-8 md:h-8" />
                       </div>
                       <h4 className="font-display text-[18px] font-bold text-slate-900 mb-2">How can I help you today?</h4>
                       <p className="text-[14px] md:text-[13px] text-slate-500 max-w-sm mb-6 md:mb-8">
                          Paste a screenshot of a doubt, type an organic chemistry reaction, or ask me to explain a concept.
                       </p>
                       
                        <div className="flex flex-col md:flex-row md:flex-wrap items-stretch md:items-center justify-center gap-2 w-full max-w-3xl mx-auto md:px-4">
                          {[
                            "Generate a 10-min Biology rapid-fire quiz",
                            "Roast my study schedule and build me a better one",
                            "Explain Quantum Mechanics like I'm 5 years old",
                            "Teach me Organic Chemistry mechanisms using real-life drama"
                          ].map(pill => (
                             <button key={pill} onClick={() => handleSend(pill)} className="tap text-left md:text-center px-4 py-3 md:py-2 rounded-2xl md:rounded-xl bg-white border border-slate-200 text-slate-700 md:text-slate-600 text-[14px] md:text-[12px] font-medium md:font-semibold hover:border-indigo-400 hover:text-indigo-600 active:bg-slate-50">
                                {pill}
                             </button>
                          ))}
                        </div>
                   </div>
                 ) : (
                   <div className="z-10 w-full max-w-3xl mx-auto flex flex-col gap-4 md:gap-6 py-2 md:py-4">
                      {messages.map((m, i) => (
                        <div key={i} className={`flex w-full ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                           <div className={`px-4 py-3 md:p-4 rounded-[20px] md:rounded-2xl max-w-[88%] md:max-w-[85%] text-[15px] md:text-[13px] leading-relaxed shadow-sm ${
                             m.role === "user" 
                               ? "bg-indigo-600 text-white rounded-br-none" 
                               : "bg-white border border-slate-200 text-slate-700 rounded-bl-none prose prose-sm max-w-none"
                           }`}>
                             {m.role === "user" ? (
                               m.content
                             ) : m.content === "" ? (
                               /* Typing indicator while waiting for first token */
                               <div className="flex items-center gap-2">
                                 <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                                 <span className="text-slate-400">Thinking...</span>
                               </div>
                             ) : (
                               <div className="relative">
                                 <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                   {m.content}
                                 </ReactMarkdown>
                                 {/* Show blinking cursor on active streaming message */}
                                 {generating && i === messages.length - 1 && (
                                   <span className="inline-block w-2 h-4 bg-indigo-500 rounded-sm ml-0.5 animate-pulse align-middle" />
                                 )}
                               </div>
                             )}
                           </div>
                        </div>
                      ))}
                      <div ref={endOfChatRef} />
                   </div>
                 )}
             </div>
             
             {/* Input Area */}
             <div className="p-2.5 md:p-4 bg-white border-t border-slate-100 relative z-10">
                <div className="relative flex items-center">
                   <div className="absolute left-4 text-slate-400 hidden md:block"><Sparkles className="w-4 h-4" /></div>
                   <input 
                     type="text" 
                     enterKeyHint="send"
                     aria-label="Message AbhyasCore"
                     value={query}
                     onChange={(e) => setQuery(e.target.value)}
                     onKeyDown={(e) => e.key === "Enter" && handleSend(query)}
                     placeholder="Message AbhyasCore..." 
                     className="w-full h-12 md:h-14 bg-slate-50 border border-slate-200 rounded-full md:rounded-2xl pl-4 md:pl-12 pr-14 md:pr-32 text-[16px] md:text-[14px] font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all placeholder:text-slate-400 shadow-inner disabled:opacity-50" 
                     disabled={generating || !canUseAITutor}
                   />
                   <div className="absolute right-14 flex items-center gap-1.5 px-2.5 py-1 bg-slate-200/50 rounded-lg text-[11px] font-bold text-slate-500 hidden sm:flex">
                     <span>{(remainingAITokens / 1000).toFixed(0)}k / {(limits.aiTokensPerDay / 1000).toFixed(0)}k</span>
                   </div>
                   <button 
                      onClick={() => handleSend(query)}
                      disabled={generating || !canUseAITutor} 
                      aria-label="Send"
                      className="tap absolute right-1 md:right-1.5 w-11 h-11 bg-indigo-600 md:bg-slate-900 hover:bg-indigo-600 text-white rounded-full md:rounded-xl flex items-center justify-center shadow-md disabled:opacity-50">
                      <Send className="w-4 h-4 ml-0.5" />
                   </button>
                </div>
                <div className="text-center mt-2 md:mt-3 text-[11px] font-medium text-slate-400 hidden md:flex items-center justify-center gap-1.5">
                   <ShieldAlert className="w-3 h-3" /> AI outputs may occasionally be inaccurate.
                </div>
             </div>
          </div>
          
          {/* Right Sidebar Data Panel */}
          <div className="hidden lg:flex flex-col gap-6">
          
            <div className="relative bg-slate-900 rounded-[28px] p-6 text-white overflow-hidden shadow-2xl">
               <div className="absolute top-0 right-0 p-8 opacity-20">
                  <Zap className="w-32 h-32 text-indigo-500" />
               </div>
               
               <div className="relative z-10">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-indigo-500/30 bg-indigo-500/10 text-[11px] font-bold uppercase tracking-[0.2em] text-indigo-300 mb-6 backdrop-blur-md">
                     Recommended by AI
                  </div>
                  <h3 className="font-display text-[24px] font-bold mb-3 leading-tight">Thermodynamics <br/> <span className="text-indigo-400">Deep Dive</span></h3>
                  <p className="text-[13px] text-slate-300 leading-relaxed mb-6">
                     Based on your last mock test, your accuracy on isothermal and adiabatic processes dropped by 18%. Let me generate a specialized 5-question test to fix this.
                  </p>
                  
                  <button className="w-full py-3.5 bg-white/60 text-indigo-400 font-bold text-[13px] rounded-xl shadow-lg flex items-center justify-center gap-2 cursor-not-allowed" disabled>
                     <BrainCircuit className="w-4 h-4" /> Coming Soon
                  </button>
               </div>
            </div>
            
            <div className="bg-white rounded-[28px] border border-slate-200/60 p-6 shadow-sm flex-1 flex flex-col">
               <h3 className="text-[14px] font-bold text-slate-900 mb-5 flex items-center justify-between">
                 Chat History <span onClick={() => { setMessages([]); setChatHistory([]); }} className="text-[11px] text-slate-400 font-bold uppercase tracking-wider hover:text-red-500 cursor-pointer transition-colors">Clear All</span>
               </h3>
               
               <div className="space-y-3 flex-1 overflow-y-auto pr-1">
                  {chatHistory.length > 0 ? chatHistory.map((t, i) => (
                    <div key={i} className="group flex gap-3.5 items-center p-3.5 rounded-2xl border border-slate-100 bg-slate-50 hover:bg-white hover:border-slate-200 hover:shadow-sm cursor-pointer transition-all">
                       <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center group-hover:bg-indigo-100 transition-colors shrink-0">
                          <BookOpen className="w-4 h-4 text-indigo-500" />
                       </div>
                       <div className="flex-1 min-w-0">
                          <div className="text-[12px] font-bold text-slate-700 group-hover:text-slate-900 leading-tight mb-1 truncate">{t.title}</div>
                          <div className="text-[11px] font-medium text-slate-400">
                             {t.timestamp?.seconds ? new Date(t.timestamp.seconds * 1000).toLocaleDateString() : "Just now"}
                          </div>
                       </div>
                    </div>
                  )) : (
                     <div className="text-center py-6 text-slate-400 text-[12px] font-medium">No chat history yet.</div>
                  )}
               </div>
               
            </div>
            
          </div>
        </div>
      </div>
    </DashboardShell>
  );
}
