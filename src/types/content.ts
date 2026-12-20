export interface Playlist {
  id: string
  title: string
  description: string | null
  image_url: string | null
  sort_order: number
  is_active: boolean
  created_at: string
  video_count?: number
}

export interface Video {
  id: string
  playlist_id: string
  title: string
  description: string | null
  drive_file_id: string | null
  video_url: string | null
  video_source: 'GOOGLE_DRIVE' | 'DIRECT' | null
  sort_order: number
  is_active: boolean
  isQuiz?: boolean | number
  created_at: string
  // Attendance window (ISO UTC). Both null: the lesson is outside the streak.
  attend_from: string | null
  attend_until: string | null
  // The lesson's in-site quiz (a card in its attachments). Students get it only when it is shown and has questions.
  quiz_id?: string | null
  // Admins only: whether students can see that quiz.
  quiz_active?: boolean | null
}

export type AttachmentType = 'PDF' | 'POWERPOINT' | 'WORD' | 'SPREADSHEET' | 'GOOGLE_FORM' | 'GEMINI_QUIZ' | 'LINK' | 'OTHER'

export interface Attachment {
  id: string
  video_id: string
  title: string
  description: string | null
  url: string
  file_type: AttachmentType
  sort_order: number
  is_active: boolean
  created_at: string
}
