import React, { useState, useRef } from 'react';
import {
  Upload,
  FileText,
  Database as DatabaseIcon,
  Loader2,
  Globe,
  Download,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';
import { useProject } from '../contexts/ProjectContext';
import { auth } from '../firebase';
import { localDb } from '../lib/localDb';

const DEFAULT_ONLINE_REPO_URL = 'https://github.com/ai-socialimpact/SEARCHNIRMAN1';

const SUPPORTED_CONFIG_FILES = new Set([
  'schemadescription.txt',
  'few_shot_description.txt',
  'classifer_guidelines.txt',
  'Few_shot_examples.json',
]);

const MAX_FIRESTORE_TEXT_LENGTH = 500000;

function isEncryptedCsvFile(fileName: string): boolean {
  return fileName.toLowerCase().endsWith('.csv.enc');
}

function isPlainCsvFile(fileName: string): boolean {
  return fileName.toLowerCase().endsWith('.csv');
}

function isSupportedProjectFile(fileName: string): boolean {
  return (
    SUPPORTED_CONFIG_FILES.has(fileName) ||
    isEncryptedCsvFile(fileName) ||
    isPlainCsvFile(fileName)
  );
}

async function decryptCsvOnServer(encryptedBuffer: ArrayBuffer): Promise<Blob> {
  if (encryptedBuffer.byteLength < 28) {
    throw new Error('Encrypted file is invalid or truncated.');
  }
  const idToken = await auth.currentUser?.getIdToken();
  if (!idToken) {
    throw new Error('You must be signed in to decrypt encrypted CSV files.');
  }

  const res = await fetch('/api/decrypt-csv', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      Authorization: `Bearer ${idToken}`,
    },
    body: encryptedBuffer,
  });

  if (!res.ok) {
    let message = `Server decryption failed (status ${res.status}).`;
    try {
      const errJson = await res.json();
      if (errJson?.error) message = errJson.error;
    } catch {
      // Ignore JSON parse error
    }
    throw new Error(message);
  }

  const decryptedBuffer = await res.arrayBuffer();
  return new Blob([decryptedBuffer], { type: 'text/csv' });
}

interface ParsedGitHubRepo {
  owner: string;
  repo: string;
  branch?: string;
  subPath?: string;
}

function parseGitHubRepoUrl(url: URL): ParsedGitHubRepo | null {
  const hostname = url.hostname.toLowerCase();
  if (hostname !== 'github.com' && hostname !== 'www.github.com') {
    return null;
  }

  const segments = url.pathname
    .replace(/\.git$/i, '')
    .split('/')
    .filter(Boolean);

  if (segments.length < 2) {
    return null;
  }

  const [owner, repo, mode, branch, ...rest] = segments;
  if (mode === 'tree' && branch) {
    return {
      owner,
      repo,
      branch,
      subPath: rest.length > 0 ? rest.join('/') : undefined,
    };
  }

  return { owner, repo };
}

export const Files: React.FC = () => {
  const { currentProject, updateProject } = useProject();
  const [isUploading, setIsUploading] = useState(false);
  const [showOnlineFetch, setShowOnlineFetch] = useState(false);
  const [onlineUrl, setOnlineUrl] = useState(DEFAULT_ONLINE_REPO_URL);
  const [isFetchingOnline, setIsFetchingOnline] = useState(false);
  const [fetchProgress, setFetchProgress] = useState<string | null>(null);
  const [fetchStatus, setFetchStatus] = useState<{
    type: 'success' | 'error';
    message: string;
    files?: string[];
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const upsertLocalCsv = async (projectId: string, fileName: string, content: Blob, mimeType: string) => {
    const existing = await localDb.files
      .where({ projectId, name: fileName })
      .first();

    if (existing?.id !== undefined) {
      await localDb.files.update(existing.id, {
        content,
        type: mimeType || 'text/csv',
        uploadedAt: new Date().toISOString(),
      });
    } else {
      await localDb.files.put({
        projectId,
        name: fileName,
        content,
        type: mimeType || 'text/csv',
        uploadedAt: new Date().toISOString(),
      });
    }
  };

  const applyNamedFile = async (
    fileName: string,
    contentBlobOrText: Blob | string,
    mimeType: string,
    updates: Record<string, any>,
    newDataFiles: { name: string; url: string }[],
    projectId: string
  ): Promise<string | null> => {
    if (fileName === 'schemadescription.txt') {
      const text = typeof contentBlobOrText === 'string' ? contentBlobOrText : await contentBlobOrText.text();
      if (text.length > MAX_FIRESTORE_TEXT_LENGTH) {
        throw new Error(`${fileName} exceeds maximum allowed size (${MAX_FIRESTORE_TEXT_LENGTH} characters).`);
      }
      updates.schemaDescription = text;
      return fileName;
    }
    if (fileName === 'few_shot_description.txt') {
      const text = typeof contentBlobOrText === 'string' ? contentBlobOrText : await contentBlobOrText.text();
      if (text.length > MAX_FIRESTORE_TEXT_LENGTH) {
        throw new Error(`${fileName} exceeds maximum allowed size (${MAX_FIRESTORE_TEXT_LENGTH} characters).`);
      }
      updates.fewShotDescription = text;
      return fileName;
    }
    if (fileName === 'classifer_guidelines.txt') {
      const text = typeof contentBlobOrText === 'string' ? contentBlobOrText : await contentBlobOrText.text();
      if (text.length > MAX_FIRESTORE_TEXT_LENGTH) {
        throw new Error(`${fileName} exceeds maximum allowed size (${MAX_FIRESTORE_TEXT_LENGTH} characters).`);
      }
      updates.classifierGuidelines = text;
      return fileName;
    }
    if (fileName === 'Few_shot_examples.json') {
      const text = typeof contentBlobOrText === 'string' ? contentBlobOrText : await contentBlobOrText.text();
      if (text.length > MAX_FIRESTORE_TEXT_LENGTH) {
        throw new Error(`${fileName} exceeds maximum allowed size (${MAX_FIRESTORE_TEXT_LENGTH} characters).`);
      }
      updates.fewShotExamples = text;
      return fileName;
    }
    if (isEncryptedCsvFile(fileName)) {
      const encryptedBuffer =
        typeof contentBlobOrText === 'string'
          ? new TextEncoder().encode(contentBlobOrText).buffer
          : await contentBlobOrText.arrayBuffer();
      const csvBlob = await decryptCsvOnServer(encryptedBuffer);
      const csvFileName = fileName.slice(0, -4); // strip trailing .enc

      await upsertLocalCsv(projectId, csvFileName, csvBlob, 'text/csv');

      const localUrl = `local://${csvFileName}`;
      if (!newDataFiles.find((f) => f.name === csvFileName)) {
        newDataFiles.push({
          name: csvFileName,
          url: localUrl,
        });
      }
      return `${csvFileName} (decrypted from ${fileName})`;
    }
    if (isPlainCsvFile(fileName)) {
      const blob =
        typeof contentBlobOrText === 'string'
          ? new Blob([contentBlobOrText], { type: mimeType || 'text/csv' })
          : contentBlobOrText;
      await upsertLocalCsv(projectId, fileName, blob, mimeType || 'text/csv');

      const localUrl = `local://${fileName}`;
      if (!newDataFiles.find((f) => f.name === fileName)) {
        newDataFiles.push({
          name: fileName,
          url: localUrl,
        });
      }
      return fileName;
    }
    return null;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !currentProject) return;

    setIsUploading(true);
    try {
      const updates: any = {};
      const newDataFiles: { name: string; url: string }[] = [...(currentProject.dataFiles || [])];

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        await applyNamedFile(
          file.name,
          file,
          file.type,
          updates,
          newDataFiles,
          currentProject.projectId
        );
      }

      if (Object.keys(updates).length > 0 || newDataFiles.length > (currentProject.dataFiles?.length || 0)) {
        await updateProject(currentProject.projectId, {
          ...updates,
          dataFiles: newDataFiles,
        });
      }

      setFetchStatus({
        type: 'success',
        message: 'Files saved to browser storage successfully!',
      });
    } catch (error: any) {
      console.error('Error saving files locally:', error);
      setFetchStatus({
        type: 'error',
        message: error?.message || 'Failed to save files locally.',
      });
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFetchFromOnline = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentProject) return;

    const rawLines = onlineUrl
      .split(/[\r\n,]+/)
      .map((line) => line.trim())
      .filter(Boolean);

    if (rawLines.length === 0) {
      setFetchStatus({
        type: 'error',
        message: 'Please enter a valid GitHub repository URL or file URL.',
      });
      return;
    }

    setIsFetchingOnline(true);
    setFetchStatus(null);
    setFetchProgress('Connecting to source...');

    try {
      const updates: Record<string, any> = {};
      const newDataFiles: { name: string; url: string }[] = [...(currentProject.dataFiles || [])];
      const downloadedNames: string[] = [];

      for (const rawLine of rawLines) {
        let parsedUrl: URL;
        try {
          parsedUrl = new URL(rawLine);
        } catch {
          throw new Error(`Invalid URL: "${rawLine}". Please enter a full https:// URL.`);
        }

        if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
          throw new Error(`Unsupported URL protocol for "${rawLine}". Use https://.`);
        }

        const ghRepo = parseGitHubRepoUrl(parsedUrl);
        if (ghRepo) {
          setFetchProgress(`Listing files in ${ghRepo.owner}/${ghRepo.repo}...`);
          const apiUrl = `https://api.github.com/repos/${encodeURIComponent(ghRepo.owner)}/${encodeURIComponent(ghRepo.repo)}/contents${
            ghRepo.subPath ? `/${ghRepo.subPath.split('/').map(encodeURIComponent).join('/')}` : ''
          }${ghRepo.branch ? `?ref=${encodeURIComponent(ghRepo.branch)}` : ''}`;

          const listRes = await fetch(apiUrl, {
            headers: { Accept: 'application/vnd.github+json' },
          });

          if (!listRes.ok) {
            throw new Error(`Could not list repository files (GitHub responded ${listRes.status}).`);
          }

          const entries = await listRes.json();
          if (!Array.isArray(entries)) {
            throw new Error('The provided GitHub URL does not point to a repository directory.');
          }

          const hasEncryptedCsvs = entries.some(
            (entry: any) =>
              entry?.type === 'file' &&
              typeof entry?.name === 'string' &&
              isEncryptedCsvFile(entry.name)
          );

          // Download config files + encrypted *.csv.enc files (instead of plain *.csv when .csv.enc exists)
          const targetEntries = entries.filter((entry: any) => {
            if (entry?.type !== 'file' || typeof entry?.name !== 'string') return false;
            if (SUPPORTED_CONFIG_FILES.has(entry.name)) return true;
            if (isEncryptedCsvFile(entry.name)) return true;
            if (!hasEncryptedCsvs && isPlainCsvFile(entry.name)) return true;
            return false;
          });

          if (targetEntries.length === 0) {
            throw new Error(
              'No supported project files (*.csv.enc, *.csv, schemadescription.txt, few_shot_description.txt, classifer_guidelines.txt, Few_shot_examples.json) were found in this repository.'
            );
          }

          for (let i = 0; i < targetEntries.length; i++) {
            const entry = targetEntries[i];
            const downloadUrl =
              entry.download_url ||
              `https://raw.githubusercontent.com/${ghRepo.owner}/${ghRepo.repo}/${ghRepo.branch || 'main'}/${entry.path}`;

            const isEnc = isEncryptedCsvFile(entry.name);
            setFetchProgress(
              `${isEnc ? 'Downloading & decrypting' : 'Downloading'} ${entry.name} (${i + 1}/${targetEntries.length})...`
            );
            const fileRes = await fetch(downloadUrl);
            if (!fileRes.ok) {
              throw new Error(`Failed to download ${entry.name} (status ${fileRes.status}).`);
            }

            if (isEnc || isPlainCsvFile(entry.name)) {
              const buffer = await fileRes.arrayBuffer();
              const blob = new Blob([buffer], {
                type: isEnc ? 'application/octet-stream' : 'text/csv',
              });
              const appliedLabel = await applyNamedFile(
                entry.name,
                blob,
                isEnc ? 'application/octet-stream' : 'text/csv',
                updates,
                newDataFiles,
                currentProject.projectId
              );
              if (appliedLabel) downloadedNames.push(appliedLabel);
            } else {
              const text = await fileRes.text();
              const appliedLabel = await applyNamedFile(
                entry.name,
                text,
                'text/plain',
                updates,
                newDataFiles,
                currentProject.projectId
              );
              if (appliedLabel) downloadedNames.push(appliedLabel);
            }
          }
        } else {
          // Direct file URL support (e.g., raw.githubusercontent.com)
          const pathParts = parsedUrl.pathname.split('/').filter(Boolean);
          const fileName = decodeURIComponent(pathParts[pathParts.length - 1] || '');
          if (!fileName || !isSupportedProjectFile(fileName)) {
            throw new Error(
              `Unsupported URL "${rawLine}". Enter a GitHub repository URL or a direct URL to a supported .txt, .json, .csv.enc, or .csv file.`
            );
          }

          const isEnc = isEncryptedCsvFile(fileName);
          setFetchProgress(`${isEnc ? 'Downloading & decrypting' : 'Downloading'} ${fileName}...`);
          const fileRes = await fetch(parsedUrl.toString());
          if (!fileRes.ok) {
            throw new Error(`Failed to download ${fileName} (status ${fileRes.status}).`);
          }

          if (isEnc || isPlainCsvFile(fileName)) {
            const buffer = await fileRes.arrayBuffer();
            const blob = new Blob([buffer], {
              type: isEnc ? 'application/octet-stream' : 'text/csv',
            });
            const appliedLabel = await applyNamedFile(
              fileName,
              blob,
              isEnc ? 'application/octet-stream' : 'text/csv',
              updates,
              newDataFiles,
              currentProject.projectId
            );
            if (appliedLabel) downloadedNames.push(appliedLabel);
          } else {
            const text = await fileRes.text();
            const appliedLabel = await applyNamedFile(
              fileName,
              text,
              'text/plain',
              updates,
              newDataFiles,
              currentProject.projectId
            );
            if (appliedLabel) downloadedNames.push(appliedLabel);
          }
        }
      }

      setFetchProgress('Saving files to project...');
      await updateProject(currentProject.projectId, {
        ...updates,
        dataFiles: newDataFiles,
      });

      setFetchStatus({
        type: 'success',
        message: `Successfully fetched ${downloadedNames.length} file(s) from online.`,
        files: downloadedNames,
      });
    } catch (error: any) {
      console.error('Error fetching files from online:', error);
      setFetchStatus({
        type: 'error',
        message: error?.message || 'Failed to fetch files from the provided URL.',
      });
    } finally {
      setIsFetchingOnline(false);
      setFetchProgress(null);
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 space-y-6">
      <div className="flex flex-wrap justify-between items-center gap-4">
        <h2 className="text-lg font-semibold text-gray-900">Project Files</h2>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            multiple
            ref={fileInputRef}
            onChange={handleFileUpload}
            className="hidden"
            accept=".txt,.csv,.json,.enc"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isUploading || isFetchingOnline}
            className="flex items-center gap-2 bg-blue-50 text-blue-600 px-4 py-2 rounded-md hover:bg-blue-100 transition-colors disabled:opacity-50 font-medium text-sm"
          >
            {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {isUploading ? 'Uploading...' : 'Upload Files'}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowOnlineFetch((prev) => !prev);
              setFetchStatus(null);
            }}
            disabled={isUploading || isFetchingOnline}
            aria-label="Fetch Files from online"
            className={`flex items-center gap-2 px-4 py-2 rounded-md transition-colors disabled:opacity-50 font-medium text-sm ${
              showOnlineFetch
                ? 'bg-blue-600 text-white hover:bg-blue-700'
                : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
            }`}
          >
            <Globe className="w-4 h-4" />
            Get Files from online
          </button>
        </div>
      </div>

      {showOnlineFetch && (
        <div className="border border-blue-200 bg-blue-50/40 rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-gray-900 flex items-center gap-2">
                <Globe className="w-4 h-4 text-blue-600" />
                Fetch Files from online
              </h3>
              <p className="text-sm text-gray-600 mt-0.5">
                Enter a GitHub repository URL to download the schema, few-shot, classifier guidelines, and encrypted CSV files (*.csv.enc), which are decrypted locally into CSVs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowOnlineFetch(false)}
              disabled={isFetchingOnline}
              className="text-gray-400 hover:text-gray-600 p-1 rounded-md"
              title="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <form onSubmit={handleFetchFromOnline} className="space-y-3">
            <div>
              <label htmlFor="online-repo-url" className="block text-sm font-medium text-gray-700 mb-1.5">
                Repository or File URL
              </label>
              <textarea
                id="online-repo-url"
                rows={2}
                value={onlineUrl}
                onChange={(e) => setOnlineUrl(e.target.value)}
                disabled={isFetchingOnline}
                placeholder="https://github.com/ai-socialimpact/SEARCHNIRMAN1"
                className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-sm font-mono text-gray-800 focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:opacity-60"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-gray-500">
                Fetches schemadescription.txt, few_shot_description.txt, classifer_guidelines.txt, Few_shot_examples.json, and *.csv.enc (decrypted via server secret KEYFORDECRYPTINGCSV)
              </span>
              <button
                type="submit"
                disabled={isFetchingOnline || !onlineUrl.trim()}
                className="inline-flex items-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {isFetchingOnline ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    {fetchProgress || 'Fetching...'}
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    Fetch Files
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {fetchStatus && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm flex items-start gap-2.5 ${
            fetchStatus.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {fetchStatus.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
          )}
          <div>
            <p className="font-medium">{fetchStatus.message}</p>
            {fetchStatus.files && fetchStatus.files.length > 0 && (
              <p className="text-xs mt-1 text-emerald-700">
                Downloaded: {fetchStatus.files.join(', ')}
              </p>
            )}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="border border-gray-200 rounded-lg p-4 flex items-start gap-3">
          <div className="p-2 bg-gray-50 rounded-md text-gray-500">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-medium text-gray-900">schemadescription.txt</h3>
            <p className="text-sm text-gray-500">
              {currentProject?.schemaDescription ? 'Uploaded' : 'Upload to define schema'}
            </p>
          </div>
        </div>

        <div className="border border-gray-200 rounded-lg p-4 flex items-start gap-3">
          <div className="p-2 bg-gray-50 rounded-md text-gray-500">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-medium text-gray-900">few_shot_description.txt</h3>
            <p className="text-sm text-gray-500">
              {currentProject?.fewShotDescription ? 'Uploaded' : 'Upload for examples'}
            </p>
          </div>
        </div>

        <div className="border border-gray-200 rounded-lg p-4 flex items-start gap-3">
          <div className="p-2 bg-gray-50 rounded-md text-gray-500">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-medium text-gray-900">classifer_guidelines.txt</h3>
            <p className="text-sm text-gray-500">
              {currentProject?.classifierGuidelines ? 'Uploaded' : 'Upload for classifier'}
            </p>
          </div>
        </div>

        <div className="border border-gray-200 rounded-lg p-4 flex items-start gap-3">
          <div className="p-2 bg-gray-50 rounded-md text-gray-500">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-medium text-gray-900">Few_shot_examples.json</h3>
            <p className="text-sm text-gray-500">
              {currentProject?.fewShotExamples ? 'Uploaded' : 'Upload JSON examples'}
            </p>
          </div>
        </div>

        <div className="border border-gray-200 rounded-lg p-4 flex items-start gap-3 md:col-span-2">
          <div className="p-2 bg-gray-50 rounded-md text-gray-500">
            <DatabaseIcon className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <h3 className="font-medium text-gray-900">Data Files (*.csv)</h3>
            <p className="text-sm text-gray-500">
              {currentProject?.dataFiles?.length || 0} file(s) uploaded
            </p>
            {currentProject?.dataFiles && currentProject.dataFiles.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-2">
                {currentProject.dataFiles.map((df) => (
                  <span
                    key={df.name}
                    className="inline-flex items-center px-2.5 py-0.5 rounded text-xs font-medium bg-gray-100 text-gray-700 border border-gray-200"
                  >
                    {df.name}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
