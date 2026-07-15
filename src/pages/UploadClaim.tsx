import React, { useState, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { Upload, FileText, CheckCircle, AlertCircle, Sparkles, Terminal } from 'lucide-react';

export default function UploadClaim() {
  const queryClient = useQueryClient();
  const [dragActive, setDragActive] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [jsonError, setJsonError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [uploading, setUploading] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Mutation: Upload file
  const uploadFileMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post('/api/claims/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      return res.data;
    },
    onSuccess: (data) => {
      setSuccessMsg(data.message || 'File uploaded successfully.');
      queryClient.invalidateQueries({ queryKey: ['claims-registry'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setPreviewData(null);
    },
    onError: (err: any) => {
      setErrorMsg(err.response?.data?.detail || 'Failed to upload claim file.');
    }
  });

  // Mutation: Submit JSON Text
  const submitJsonMutation = useMutation({
    mutationFn: async (payload: any) => {
      return await api.post('/api/claims/create', payload);
    },
    onSuccess: () => {
      setSuccessMsg('Claim created successfully from JSON editor.');
      queryClient.invalidateQueries({ queryKey: ['claims-registry'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard-stats'] });
      setJsonText('');
      setPreviewData(null);
    },
    onError: (err: any) => {
      setErrorMsg(err.response?.data?.detail || 'Failed to submit JSON claim.');
    }
  });

  // Drag and drop event handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      await processFile(file);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      await processFile(file);
    }
  };

  const processFile = async (file: File) => {
    setSuccessMsg('');
    setErrorMsg('');
    setUploading(true);
    
    try {
      // Create preview for JSON files
      if (file.name.endsWith('.json')) {
        const reader = new FileReader();
        reader.onload = (event) => {
          try {
            const parsed = JSON.parse(event.target?.result as string);
            setPreviewData({
              name: file.name,
              size: `${(file.size / 1024).toFixed(1)} KB`,
              type: 'JSON',
              data: parsed
            });
          } catch (e) {
            setJsonError('Uploaded JSON file contains syntax errors.');
          }
        };
        reader.readAsText(file);
      } else if (file.name.endsWith('.csv')) {
        setPreviewData({
          name: file.name,
          size: `${(file.size / 1024).toFixed(1)} KB`,
          type: 'CSV',
          data: null
        });
      }
      
      // Perform upload
      await uploadFileMutation.mutateAsync(file);
    } catch (e) {
      console.error(e);
    } finally {
      setUploading(false);
    }
  };

  // Live validator for Textarea copy/paste JSON
  const handleJsonTextChange = (text: string) => {
    setJsonText(text);
    setJsonError('');
    if (!text.trim()) return;
    
    try {
      const parsed = JSON.parse(text);
      setJsonError('');
      setPreviewData({
        name: 'Manual JSON Intake',
        size: 'N/A',
        type: 'JSON',
        data: parsed
      });
    } catch (e: any) {
      setJsonError(`Invalid JSON syntax: ${e.message}`);
      setPreviewData(null);
    }
  };

  const handleSubmitTextJson = async () => {
    if (jsonError || !jsonText.trim()) return;
    setSuccessMsg('');
    setErrorMsg('');
    setUploading(true);
    try {
      const parsed = JSON.parse(jsonText);
      await submitJsonMutation.mutateAsync(parsed);
    } catch (e) {
      console.error(e);
    } finally {
      setUploading(false);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleFillSample = () => {
    const sample = {
      claim_id: `CLM-00${Math.floor(Math.random() * 900) + 100}`,
      employee_name: "John Doe",
      start_date: "2026-06-15",
      end_date: "2026-06-17",
      submission_date: "2026-06-25",
      total_claimed: 650.00,
      expenses: [
        {
          category: "meals",
          description: "Daily dinners during business negotiation",
          amount: 250.00,
          receipt_attached: true
        },
        {
          category: "lodging",
          description: "Executive hotel room, 2 nights",
          amount: 400.00,
          receipt_attached: true
        }
      ]
    };
    handleJsonTextChange(JSON.stringify(sample, null, 2));
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 pl-72">
      
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">Claim Ingestion Portal</h1>
        <p className="text-gray-400 mt-1">Upload claims spreadsheet (CSV) or JSON schema structures for batch auditing.</p>
      </div>

      {/* Notifications */}
      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm flex gap-3 items-center">
          <CheckCircle className="h-5 w-5" />
          <span>{successMsg}</span>
        </div>
      )}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm flex gap-3 items-center">
          <AlertCircle className="h-5 w-5" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Upload Column */}
        <div className="space-y-6">
          
          {/* Uploader Box */}
          <div className="glass-card p-6 rounded-2xl space-y-4">
            <h3 className="text-lg font-bold text-white">Drag & Drop Uploader</h3>
            <div 
              onDragEnter={handleDrag}
              onDragOver={handleDrag}
              onDragLeave={handleDrag}
              onDrop={handleDrop}
              onClick={triggerFileInput}
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition flex flex-col items-center justify-center min-h-[200px] ${
                dragActive 
                  ? 'border-primary-500 bg-primary-500/5' 
                  : 'border-white/10 hover:border-primary-500/40 hover:bg-white/1'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                accept=".json,.csv"
                onChange={handleFileChange}
              />
              <Upload className="h-10 w-10 text-gray-500 mb-4 animate-pulse" />
              <p className="text-sm font-semibold text-white">Drag your claim file here, or browse files</p>
              <p className="text-xs text-gray-500 mt-1.5">Supports CSV or JSON (files up to 10MB)</p>
              
              {uploading && (
                <div className="mt-4 flex items-center gap-2 text-xs text-primary-400">
                  <div className="h-4 w-4 border-2 border-primary-500/30 border-t-primary-500 rounded-full animate-spin" />
                  <span>Processing document schema...</span>
                </div>
              )}
            </div>
          </div>

          {/* Copy-Paste Text Area */}
          <div className="glass-card p-6 rounded-2xl space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Terminal className="h-4 w-4 text-purple-400" />
                <span>Structured JSON Editor</span>
              </h3>
              <button
                onClick={handleFillSample}
                className="text-xs text-primary-400 hover:text-primary-300 font-semibold transition"
              >
                Insert Test Template
              </button>
            </div>
            <div className="relative">
              <textarea
                value={jsonText}
                onChange={(e) => handleJsonTextChange(e.target.value)}
                placeholder='{\n  "claim_id": "CLM-006",\n  "employee_name": "F. Taylor",\n  ...\n}'
                className="w-full h-64 bg-[#0a0c16] border border-white/5 rounded-xl p-4 font-mono text-xs text-emerald-400 focus:outline-none focus:border-primary-500 placeholder-gray-700 leading-normal"
              />
            </div>
            {jsonError && (
              <p className="text-xs text-red-400 flex items-center gap-1.5">
                <AlertCircle className="h-3.5 w-3.5" />
                <span>{jsonError}</span>
              </p>
            )}
            
            <button
              onClick={handleSubmitTextJson}
              disabled={!!jsonError || !jsonText.trim() || uploading}
              className="w-full py-3 bg-gradient-to-r from-primary-500 to-purple-600 hover:from-primary-600 hover:to-purple-700 text-white text-xs font-bold rounded-xl shadow-lg shadow-primary-500/10 disabled:opacity-40 transition flex items-center justify-center gap-2"
            >
              <Sparkles className="h-4 w-4" />
              <span>Submit claim to registry</span>
            </button>
          </div>

        </div>

        {/* Preview Column */}
        <div className="glass-card p-6 rounded-2xl flex flex-col justify-between">
          <div>
            <h3 className="text-lg font-bold text-white mb-6">Audited Document Preview</h3>
            
            {previewData ? (
              <div className="space-y-6">
                
                {/* File info banner */}
                <div className="p-4 rounded-xl bg-white/2 border border-white/5 flex gap-4 items-center">
                  <div className="h-10 w-10 rounded-lg bg-primary-500/10 flex items-center justify-center text-primary-400">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">{previewData.name}</p>
                    <p className="text-[10px] text-gray-500 uppercase tracking-wider">{previewData.type} File • {previewData.size}</p>
                  </div>
                </div>

                {/* Claim preview cards (JSON only) */}
                {previewData.type === 'JSON' && previewData.data && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4 text-xs">
                      <div>
                        <span className="text-gray-500">Claim ID:</span>
                        <p className="font-bold text-white">{previewData.data.claim_id}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Employee:</span>
                        <p className="font-bold text-white">{previewData.data.employee_name}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Trip Range:</span>
                        <p className="text-gray-300 font-medium">{previewData.data.start_date} to {previewData.data.end_date}</p>
                      </div>
                      <div>
                        <span className="text-gray-500">Total Claimed:</span>
                        <p className="text-emerald-400 font-bold">${previewData.data.total_claimed?.toFixed(2)}</p>
                      </div>
                    </div>

                    <div className="border border-white/5 rounded-xl overflow-hidden text-xs">
                      <div className="bg-white/3 py-2 px-4 text-gray-400 font-semibold border-b border-white/5">
                        Claimed items list ({previewData.data.expenses?.length || 0})
                      </div>
                      <div className="divide-y divide-white/5 max-h-56 overflow-y-auto">
                        {previewData.data.expenses?.map((item: any, idx: number) => (
                          <div key={idx} className="p-3 flex justify-between items-center">
                            <div>
                              <p className="font-bold text-white capitalize text-[11px]">{item.category}</p>
                              <p className="text-gray-500 text-[10px]">{item.description}</p>
                            </div>
                            <div className="text-right">
                              <p className="font-semibold text-gray-300">${item.amount?.toFixed(2)}</p>
                              <span className="text-[9px] text-gray-500 font-semibold">Receipt: {item.receipt_attached ? 'YES' : 'NO'}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {previewData.type === 'CSV' && (
                  <div className="p-8 text-center text-gray-500 border border-white/5 rounded-xl">
                    CSV file ready for batch processing. Submit to parse all claims.
                  </div>
                )}

              </div>
            ) : (
              <div className="flex flex-col items-center justify-center border border-white/5 border-dashed rounded-xl h-96 text-gray-500 text-sm">
                No active document loaded.
              </div>
            )}
          </div>
          
          <div className="text-center text-[10px] text-gray-500 mt-6 pt-4 border-t border-white/5">
            System automatically validates JSON structures against claims schema before DB insertion.
          </div>
        </div>

      </div>

    </div>
  );
}
