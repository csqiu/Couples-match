'use server';
import { revalidatePath } from 'next/cache';
import { requireAdmin } from '@/lib/admin';
import { createClient } from '@/lib/supabase/server';

/** Marks a report new, seen or done, with an optional note to self. */
export async function triageFeedback(
  id: string,
  status: 'new' | 'seen' | 'done',
  note?: string,
): Promise<{ error?: string }> {
  await requireAdmin();
  if (!['new', 'seen', 'done'].includes(status)) return { error: 'Unknown status.' };
  const supabase = await createClient();
  const { error } = await supabase
    .from('feedback')
    .update({ status, ...(note !== undefined ? { admin_note: note.trim().slice(0, 2000) || null } : {}) })
    .eq('id', id);
  if (error) return { error: error.message };
  revalidatePath('/admin/feedback');
  return {};
}
