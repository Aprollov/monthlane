"use client";

import { useState } from "react";
import { toDateKey } from "../dates";
import { MoreHorizontal } from "../icons";
import type { ReadingItem } from "../types";

type Props = {
  items: ReadingItem[];
  archivedItems: ReadingItem[];
  today: string;
  onOpen: (item: ReadingItem) => void;
  onRename: (item: ReadingItem, title: string) => Promise<void>;
  onMarkRead: (item: ReadingItem) => void;
  onDelete: (item: ReadingItem) => void;
  onRestore: (item: ReadingItem) => void;
};

const addedLabel = (item: ReadingItem, today: string) => {
  const date = item.createdAt.length === 10 ? item.createdAt : toDateKey(new Date(item.createdAt));
  return date === today ? "Added today" : `Added ${date}`;
};

function sourceName(item: ReadingItem) {
  if (item.platform && item.platform !== "Web") return item.platform;
  try { return new URL(item.url).hostname.replace(/^www\./,""); } catch { return "Web"; }
}
const displayTitle = (item: ReadingItem) => item.title?.trim() && !/^https?:\/\//i.test(item.title) ? item.title : sourceName(item);

function ReadingCard({
  item,
  today,
  onOpen,
  onMarkRead, onRename,
  onDelete,
}: Omit<Props, "items" | "archivedItems" | "onRestore"> & { item: ReadingItem }) {
  return (
    <article className="laterReadCard">
      <button
        className="laterReadCardContent"
        type="button"
        onClick={() => onOpen(item)}
        aria-label={`Open ${displayTitle(item)}`}
      >
        <strong className="laterReadCardTitle">{displayTitle(item)}</strong>
        <span className="readingByline">{item.platformIcon} {sourceName(item)} · {addedLabel(item,today)}</span>
      </button>
      <details className="laterReadMenu">
        <summary aria-label={`More actions for ${displayTitle(item)}`}><MoreHorizontal /></summary>
        <div>
          <span className="readingMenuUrl">{item.url}</span>
          <button type="button" onClick={async () => { const title=window.prompt("Article title",displayTitle(item))?.trim(); if(title) await onRename(item,title); }}>Rename</button>
          <button type="button" onClick={() => onMarkRead(item)}>Mark as read</button>
          <button className="danger" type="button" onClick={() => onDelete(item)}>Delete</button>
        </div>
      </details>
    </article>
  );
}

export function LaterReadList({
  items,
  archivedItems,
  today,
  onOpen,
  onMarkRead,
  onDelete,
  onRestore, onRename,
}: Props) {
  const [archiveOpen, setArchiveOpen] = useState(false);
  return (
    <section className="laterReadSection" aria-labelledby="later-reading-title">
      <header className="laterReadSectionHeader">
        <div>
          <p>Capture → Read → Archive</p>
          <h3 id="later-reading-title">Read Later</h3>
        </div>
        <span>{items.length}</span>
      </header>
      {items.length ? (
        <div className="laterReadGrid">
          {items.map((item) => (
            <ReadingCard
              key={item.id}
              item={item}
              today={today}
              onOpen={onOpen} onRename={onRename}
              onMarkRead={onMarkRead}
              onDelete={onDelete}
            />
          ))}
        </div>
      ) : <p className="laterReadEmpty">粘贴想稍后阅读的链接，它会安静地留在这里。</p>}
      {archivedItems.length > 0 && (
        <section className="laterReadArchive">
          <button type="button" aria-expanded={archiveOpen} onClick={() => setArchiveOpen((current) => !current)}>
            <span>Archive</span><small>{archivedItems.length}</small>
          </button>
          {archiveOpen && (
            <div className="laterReadArchiveList">
              {archivedItems.map((item) => (
                <article key={item.id}>
                  <span aria-hidden="true">{item.platformIcon}</span>
                  <button type="button" onClick={() => onOpen(item)}>
                    <strong>{displayTitle(item)}</strong><small>{item.platform} · Read</small>
                  </button>
                  <button type="button" onClick={() => onRestore(item)}>Unread</button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </section>
  );
}
