"use client"

import { useEffect, useMemo, useState } from "react"
import { AlertCircle, ArrowLeft, Building2, MessageSquare, Plus, Send, X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useMessages } from "@/hooks/useMessages"
import { useUserContext } from "@/hooks/useUserContext"
import { useNotifications } from "@/hooks/useNotifications"
import { useParentPortal } from "@/hooks/use-parent-portal"
import { ParentPageHeader } from "@/components/parent/ParentPageHeader"
import { ParentEmptyState } from "@/components/parent/ParentEmptyState"

export default function ParentsMessagesPage() {
  const { utilisateur } = useUserContext()
  const userId = utilisateur?.id ?? null
  const { success: showSuccess, error: showError } = useNotifications()
  const { children: linkedChildren } = useParentPortal()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showConversationList, setShowConversationList] = useState(false)
  const [draft, setDraft] = useState("")
  const [isSending, setIsSending] = useState(false)
  const [showNewConversation, setShowNewConversation] = useState(false)
  const [newSubject, setNewSubject] = useState("")
  const [newMessage, setNewMessage] = useState("")
  const [newEstablishmentId, setNewEstablishmentId] = useState("")
  const [isCreating, setIsCreating] = useState(false)

  const { conversations, messages, sendMessage, startParentConversation, markConversationRead } = useMessages(null, userId, selectedId)

  const establishmentOptions = useMemo(() => {
    const unique = new Map<string, string[]>()
    linkedChildren.forEach((child) => {
      const label = `${child.first_name} ${child.last_name}`.trim()
      const names = unique.get(child.establishment_id) ?? []
      if (label && !names.includes(label)) names.push(label)
      unique.set(child.establishment_id, names)
    })
    return Array.from(unique.entries()).map(([id, names]) => ({ id, label: `Établissement de ${names.join(", ")}` }))
  }, [linkedChildren])

  useEffect(() => {
    if (!newEstablishmentId && establishmentOptions.length) setNewEstablishmentId(establishmentOptions[0].id)
    if (newEstablishmentId && !establishmentOptions.some((option) => option.id === newEstablishmentId)) {
      setNewEstablishmentId(establishmentOptions[0]?.id ?? "")
    }
  }, [establishmentOptions, newEstablishmentId])

  useEffect(() => {
    if (!conversations.data.length) {
      setSelectedId(null)
      return
    }
    if (!selectedId || !conversations.data.some((conversation) => conversation.id === selectedId)) {
      setSelectedId(conversations.data[0].id)
    }
  }, [conversations.data, selectedId])

  useEffect(() => {
    if (!selectedId || !userId) return
    void markConversationRead(selectedId, userId)
  }, [selectedId, userId, markConversationRead])

  const selectedConversation = useMemo(
    () => conversations.data.find((conversation) => conversation.id === selectedId) ?? null,
    [conversations.data, selectedId],
  )

  const handleSend = async () => {
    const content = draft.trim()
    if (!selectedId || !userId || !content || content.length > 4000) return

    try {
      setIsSending(true)
      await sendMessage({ conversation_id: selectedId, sender_id: userId, content })
      setDraft("")
      showSuccess("Message envoyé.")
    } catch (error) {
      showError(error instanceof Error ? error.message : "Impossible d’envoyer le message.")
    } finally {
      setIsSending(false)
    }
  }

  const handleStartConversation = async () => {
    const subject = newSubject.trim()
    const initialMessage = newMessage.trim()
    if (!newEstablishmentId || subject.length < 3 || subject.length > 120 || !initialMessage || initialMessage.length > 4000) return

    try {
      setIsCreating(true)
      const conversationId = await startParentConversation({
        establishment_id: newEstablishmentId,
        subject,
        initial_message: initialMessage,
      })
      await conversations.refetch()
      setSelectedId(conversationId)
      setShowConversationList(false)
      setShowNewConversation(false)
      setNewSubject("")
      setNewMessage("")
      showSuccess("Votre message a été envoyé à l’administration.")
    } catch (error) {
      showError(error instanceof Error ? error.message : "Impossible de contacter l’administration.")
    } finally {
      setIsCreating(false)
    }
  }

  return (
    <div className="space-y-6">
      <ParentPageHeader
        eyebrow="Communication"
        title="Messages"
        description="Échangez avec les établissements et les enseignants auxquels vous avez accès."
      />

      <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-600">Vous pouvez aussi écrire directement à l’administration de l’école.</p>
        <Button type="button" onClick={() => setShowNewConversation(true)} disabled={!establishmentOptions.length}>
          <Plus className="mr-2 h-4 w-4" /> Nouvelle conversation
        </Button>
      </div>

      {conversations.error ? (
        <div className="flex flex-col gap-3 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
          <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" />{conversations.error}</span>
          <Button variant="outline" size="sm" onClick={() => void conversations.refetch()}>Réessayer</Button>
        </div>
      ) : conversations.isLoading ? (
        <div className="border-y border-slate-200 bg-white px-5 py-8 text-sm text-slate-500">Chargement des conversations…</div>
      ) : !conversations.data.length ? (
        <div className="border-y border-slate-200 bg-white px-5 py-10 text-center">
          <MessageSquare className="mx-auto h-9 w-9 text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900">Aucune conversation pour le moment</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">Vous pouvez démarrer un échange avec l’administration de l’établissement de votre enfant.</p>
          <Button type="button" className="mt-5" onClick={() => setShowNewConversation(true)} disabled={!establishmentOptions.length}>
            <Plus className="mr-2 h-4 w-4" /> Contacter l’administration
          </Button>
          {!establishmentOptions.length && <p className="mt-3 text-xs text-slate-500">Aucun établissement n’est actuellement associé à votre compte parent.</p>}
        </div>
      ) : (
        <section className="grid min-h-[560px] border-y border-slate-200 bg-white lg:grid-cols-[320px_minmax(0,1fr)]">
          <aside className={`${showConversationList ? "block" : "hidden"} border-b border-slate-200 lg:block lg:border-b-0 lg:border-r`}>
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">Conversations</h2>
              <p className="mt-1 text-xs text-slate-500">{conversations.data.length} échange{conversations.data.length > 1 ? "s" : ""}</p>
            </div>
            <div className="divide-y divide-slate-100">
              {conversations.data.map((conversation) => (
                <button
                  key={conversation.id}
                  type="button"
                  onClick={() => { setSelectedId(conversation.id); setShowConversationList(false) }}
                  className={`w-full border-l-2 px-5 py-4 text-left transition-colors ${
                    selectedId === conversation.id
                      ? "border-blue-700 bg-blue-50"
                      : "border-transparent hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-slate-900" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{conversation.title}</p>
                      {conversation.establishment_id && (
                        <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-500">
                          <Building2 className="h-3 w-3" /> Établissement
                        </p>
                      )}
                      <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">
                        {conversation.last_message_preview || "Aucun message."}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </aside>

          <div className={`${showConversationList ? "hidden" : "flex"} min-h-[500px] min-w-0 flex-col lg:flex`}>
            {selectedConversation && <div className="border-b border-slate-200 px-3 py-2 lg:hidden"><Button type="button" variant="ghost" size="sm" onClick={() => setShowConversationList(true)}><ArrowLeft className="mr-2 h-4 w-4" />Toutes les conversations</Button></div>}
            {selectedConversation ? (
              <>
                <div className="border-b border-slate-200 px-3 py-3 sm:px-5 sm:py-4">
                  <h2 className="text-base font-semibold text-slate-900">{selectedConversation.title}</h2>
                  <p className="mt-1 text-xs text-slate-500">Conversation sécurisée de votre espace parent.</p>
                </div>

                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4 sm:px-5 sm:py-5">
                  {messages.isLoading ? (
                    <p className="text-sm text-slate-500">Chargement des messages…</p>
                  ) : messages.error ? (
                    <div className="flex flex-col gap-3 border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:flex-row sm:items-center sm:justify-between">
                      <span className="flex items-center gap-2"><AlertCircle className="h-4 w-4 shrink-0" />{messages.error}</span>
                      <Button type="button" variant="outline" size="sm" onClick={() => void messages.refetch(selectedId)}>Réessayer</Button>
                    </div>
                  ) : messages.data.length ? (
                    messages.data.map((message) => {
                      const isMine = message.sender_id === userId
                      return (
                        <div key={message.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                          <div className={`max-w-[85%] border px-4 py-3 text-sm ${
                            isMine
                              ? "border-blue-700 bg-blue-700 text-white"
                              : "border-slate-200 bg-slate-50 text-slate-900"
                          }`}>
                            {!isMine && <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{message.sender_name || "Participant"}</p>}
                            <p className="whitespace-pre-wrap break-words leading-6">{message.content}</p>
                            <p className={`mt-2 text-[10px] ${isMine ? "text-white/70" : "text-slate-500"}`}>
                              {new Date(message.created_at).toLocaleString("fr-FR", {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </p>
                          </div>
                        </div>
                      )
                    })
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-slate-500">Aucun message dans cette conversation.</div>
                  )}
                </div>

                <div className="border-t border-slate-200 px-3 py-3 sm:px-5 sm:py-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                    <div className="min-w-0 flex-1">
                      <Textarea
                        placeholder="Écrire un message…"
                        value={draft}
                        onChange={(e) => setDraft(e.target.value.slice(0, 4000))}
                        rows={3}
                        maxLength={4000}
                        className="min-h-[80px] resize-none"
                      />
                      <p className="mt-1 text-right text-[11px] text-slate-500">{draft.length}/4000</p>
                    </div>
                    <Button onClick={() => void handleSend()} disabled={isSending || !draft.trim()}>
                      <Send className="mr-2 h-4 w-4" />
                      {isSending ? "Envoi…" : "Envoyer"}
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center px-5 py-10 text-center">
                <div>
                  <MessageSquare className="mx-auto h-8 w-8 text-slate-900/40" />
                  <p className="mt-3 font-medium text-slate-900">Sélectionnez une conversation</p>
                  <p className="mt-1 text-sm text-slate-500">Choisissez un échange dans la liste.</p>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {showNewConversation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 sm:p-6" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !isCreating) setShowNewConversation(false)
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="new-conversation-title" className="w-full max-w-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-start justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 id="new-conversation-title" className="text-base font-semibold text-slate-900">Contacter l’administration</h2>
                <p className="mt-1 text-sm text-slate-500">Votre message sera transmis aux administrateurs de l’établissement.</p>
              </div>
              <button type="button" aria-label="Fermer" disabled={isCreating} onClick={() => setShowNewConversation(false)} className="p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4 px-5 py-5">
              <div>
                <label htmlFor="parent-message-establishment" className="mb-1.5 block text-sm font-medium text-slate-700">Établissement concerné</label>
                <select id="parent-message-establishment" value={newEstablishmentId} onChange={(event) => setNewEstablishmentId(event.target.value)} disabled={isCreating || establishmentOptions.length === 1} className="h-11 w-full border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-700 focus:ring-1 focus:ring-blue-700">
                  {establishmentOptions.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="parent-message-subject" className="mb-1.5 block text-sm font-medium text-slate-700">Objet</label>
                <input id="parent-message-subject" value={newSubject} onChange={(event) => setNewSubject(event.target.value.slice(0, 120))} maxLength={120} placeholder="Ex. Demande de rendez-vous" className="h-11 w-full border border-slate-300 px-3 text-sm outline-none focus:border-blue-700 focus:ring-1 focus:ring-blue-700" />
                <p className="mt-1 text-right text-xs text-slate-500">{newSubject.length}/120</p>
              </div>
              <div>
                <label htmlFor="parent-message-body" className="mb-1.5 block text-sm font-medium text-slate-700">Votre message</label>
                <Textarea id="parent-message-body" value={newMessage} onChange={(event) => setNewMessage(event.target.value.slice(0, 4000))} maxLength={4000} rows={5} placeholder="Expliquez votre demande à l’administration…" className="min-h-[120px] resize-y" />
                <p className="mt-1 text-right text-xs text-slate-500">{newMessage.length}/4000</p>
              </div>
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-slate-200 px-5 py-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" disabled={isCreating} onClick={() => setShowNewConversation(false)}>Annuler</Button>
              <Button type="button" disabled={isCreating || !newEstablishmentId || newSubject.trim().length < 3 || !newMessage.trim()} onClick={() => void handleStartConversation()}>
                <Send className="mr-2 h-4 w-4" /> {isCreating ? "Envoi…" : "Envoyer à l’administration"}
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
