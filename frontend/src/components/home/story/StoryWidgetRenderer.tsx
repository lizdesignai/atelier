// src/components/home/story/StoryWidgetRenderer.tsx
'use client';

import React from 'react';
import type { StoryWidgetInstance } from '@/lib/home/storyBoardConfig';
import type { StoryGalleryItem } from '@/lib/home/storyGalleryHelpers';
import type {
  StoryDateParts,
  StoryQuote,
  StorySafePulse,
} from '@/lib/home/storyViewHelpers';
import { StoryGalleryWidget } from './StoryGalleryWidget';
import { StoryQuotePlinth } from './StoryQuotePlinth';
import { StoryBrandWidget } from './widgets/StoryBrandWidget';
import { StoryCalendarWidget } from './widgets/StoryCalendarWidget';
import { StoryClockWidget } from './widgets/StoryClockWidget';
import { StoryLiveWidget } from './widgets/StoryLiveWidget';
import { StoryMoodWidget } from './widgets/StoryMoodWidget';

interface StoryWidgetRendererProps {
  widget: StoryWidgetInstance;
  isDarkSurface: boolean;
  dateParts: StoryDateParts;
  nowMs: number;
  isEditMode: boolean;
  safePulse: StorySafePulse;
  galleryItems: StoryGalleryItem[];
  activeGalleryItem: StoryGalleryItem | null;
  galleryFitMode: 'cover' | 'contain';
  galleryError: string | null;
  galleryUploading: boolean;
  onGalleryUpload: (file: File) => void;
  onGalleryAddUrl: (url: string) => boolean;
  onGallerySelect: (id: string) => void;
  onGalleryRemove: (id: string) => void;
  onGalleryToggleFit: () => void;
  onGalleryClearError: () => void;
  activeQuote: StoryQuote;
  customQuotes: StoryQuote[];
  isComposerOpen: boolean;
  onOpenComposer: () => void;
  onCloseComposer: () => void;
  onAddCustomQuote: (text: string, author: string) => void;
  onSelectQuote: (quote: StoryQuote) => void;
  onDeleteCustomQuote: (id: string) => void;
  moodText: string;
  onChangeMoodText: (next: string) => void;
}

export function StoryWidgetRenderer(props: StoryWidgetRendererProps) {
  const { widget, isDarkSurface, dateParts, nowMs, isEditMode, safePulse } = props;

  switch (widget.type) {
    case 'brand':
      return (
        <StoryBrandWidget
          variant={widget.variant}
          isDarkSurface={isDarkSurface}
          align={widget.align}
          scale={widget.scale}
          subtleWatermark={Boolean(widget.options?.subtleWatermark)}
        />
      );
    case 'clock':
      return (
        <StoryClockWidget
          variant={widget.variant}
          dateParts={dateParts}
          align={widget.align}
          scale={widget.scale}
          options={widget.options}
        />
      );
    case 'quote':
      return (
        <StoryQuotePlinth
          variant={widget.variant}
          align={widget.align}
          scale={widget.scale}
          showQuoteMark={widget.options?.showQuoteMark}
          showAuthor={widget.options?.showAuthor}
          quote={props.activeQuote}
          customQuotes={props.customQuotes}
          isComposerOpen={props.isComposerOpen}
          onOpenComposer={props.onOpenComposer}
          onCloseComposer={props.onCloseComposer}
          onAddCustomQuote={props.onAddCustomQuote}
          onSelectQuote={props.onSelectQuote}
          onDeleteCustomQuote={props.onDeleteCustomQuote}
        />
      );
    case 'showcase':
      return (
        <StoryGalleryWidget
          variant={widget.variant}
          isEditMode={isEditMode}
          isDarkSurface={isDarkSurface}
          items={props.galleryItems}
          activeItem={props.activeGalleryItem}
          fitMode={props.galleryFitMode}
          error={props.galleryError}
          isUploading={props.galleryUploading}
          onUploadFile={props.onGalleryUpload}
          onAddUrl={props.onGalleryAddUrl}
          onSelectImage={props.onGallerySelect}
          onRemoveImage={props.onGalleryRemove}
          onToggleFit={props.onGalleryToggleFit}
          onClearError={props.onGalleryClearError}
        />
      );
    case 'live':
      return (
        <StoryLiveWidget
          variant={widget.variant}
          pulse={safePulse}
          nowMs={nowMs}
          isEditMode={isEditMode}
          align={widget.align}
        />
      );
    case 'calendar':
      return (
        <StoryCalendarWidget
          variant={widget.variant}
          dateParts={dateParts}
          align={widget.align}
          scale={widget.scale}
        />
      );
    case 'mood':
      return (
        <StoryMoodWidget
          variant={widget.variant}
          moodText={props.moodText}
          onChangeMoodText={props.onChangeMoodText}
          isEditMode={isEditMode}
          align={widget.align}
          scale={widget.scale}
        />
      );
  }
}
