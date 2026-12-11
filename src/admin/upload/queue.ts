// Antrean unggah (PRD §10.4 langkah 7): kompres lalu unggah, 1 file sekaligus di HP dan 2 di desktop. File yang gagal
// bisa diulang sendiri tanpa mengulang yang lain.
import { useCallback, useEffect, useReducer, useRef } from 'react';
import type { Photo } from '../../../shared';
import { listMedia, uploadPhoto } from '../api';
import { checkFile, encodeVariants } from './resize';

export type UploadState = 'waiting' | 'compressing' | 'uploading' | 'done' | 'failed';

export interface UploadItem {
  key: number;
  name: string;
  state: UploadState;
  error?: string;
  /** Ada untuk kegagalan saat kompres/unggah; tidak ada untuk file yang ditolak sejak awal (format, ukuran). */
  retry?: () => void;
}

interface Job {
  key: number;
  file: File;
  state: UploadState;
  error?: string;
  retryable: boolean;
}

function defaultConcurrency(): number {
  try {
    return window.matchMedia('(pointer: coarse)').matches ? 1 : 2;
  } catch {
    return 2;
  }
}

let nextKey = 0;

/** `onUploaded` dipanggil untuk setiap foto yang berhasil diunggah (objek foto dari server). */
export function useUploadQueue(onUploaded: (photo: Photo) => void): { add(files: FileList | File[]): void; items: UploadItem[] } {
  const jobs = useRef<Job[]>([]);
  const running = useRef(0);
  const limit = useRef(2);
  const mounted = useRef(true);
  const callback = useRef(onUploaded);
  const [, rerender] = useReducer((n: number) => n + 1, 0);

  useEffect(() => {
    callback.current = onUploaded;
  });
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const change = useCallback((job: Job, state: UploadState, error?: string) => {
    job.state = state;
    job.error = error;
    if (mounted.current) rerender();
  }, []);

  const pump = useCallback(() => {
    while (running.current < limit.current) {
      const job = jobs.current.find((j) => j.state === 'waiting');
      if (!job) return;
      running.current += 1;
      void (async () => {
        try {
          change(job, 'compressing');
          const variants = await encodeVariants(job.file);
          change(job, 'uploading');
          const result = await uploadPhoto(variants);
          if (!result.ok) {
            change(job, 'failed', result.message);
            return;
          }
          change(job, 'done');
          if (mounted.current) callback.current(result.value);
        } catch (error) {
          change(job, 'failed', error instanceof Error ? error.message : String(error));
        } finally {
          running.current -= 1;
          pump();
        }
      })();
    }
  }, [change]);

  const add = useCallback(
    (files: FileList | File[]) => {
      jobs.current = jobs.current.filter((j) => j.state !== 'done');
      for (const file of Array.from(files)) {
        const problem = checkFile(file);
        jobs.current.push({
          key: ++nextKey,
          file,
          state: problem ? 'failed' : 'waiting',
          error: problem ?? undefined,
          retryable: problem === null,
        });
      }
      rerender();
      limit.current = defaultConcurrency();
      const queued = jobs.current.filter((j) => j.state === 'waiting').length;
      if (queued > 1 && limit.current > 1) {
        // Cek kuota di server tidak atomik: bila sisa kuota lebih kecil dari antrean, unggah satu per satu.
        void listMedia().then((media) => {
          if (media.ok && media.value.maxPhotos - media.value.count < queued) limit.current = 1;
          pump();
        });
      } else {
        pump();
      }
    },
    [pump],
  );

  const items: UploadItem[] = jobs.current.map((job) => ({
    key: job.key,
    name: job.file.name,
    state: job.state,
    error: job.error,
    retry:
      job.state === 'failed' && job.retryable
        ? () => {
            change(job, 'waiting');
            pump();
          }
        : undefined,
  }));

  return { add, items };
}
