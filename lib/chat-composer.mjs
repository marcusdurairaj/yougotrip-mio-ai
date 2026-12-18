// Keep the chat keyboard shortcut on the same form submission path as Send.
export function handleChatComposerKeyDown(event, canSend) {
  if (event.key !== 'Enter' || event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
  // Do not send while an input method is composing or committing text.
  if (event.nativeEvent?.isComposing || event.nativeEvent?.keyCode === 229) return;
  event.preventDefault();
  if (!event.repeat && canSend) event.currentTarget.form?.requestSubmit();
}
