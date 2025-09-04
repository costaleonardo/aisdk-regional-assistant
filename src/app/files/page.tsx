'use client';

import { useState } from 'react';
import { FileText, Upload, Search, AlertCircle } from 'lucide-react';
import FileUpload from '@/components/file-upload';
import FileList from '@/components/file-list';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function FilesPage() {
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);

  const handleUploadComplete = (files: any[]) => {
    const successfulUploads = files.filter(file => file.status === 'success');
    
    if (successfulUploads.length > 0) {
      setShowSuccessMessage(true);
      // Refresh the file list
      setRefreshTrigger(prev => prev + 1);
      
      // Hide success message after 5 seconds
      setTimeout(() => {
        setShowSuccessMessage(false);
      }, 5000);
    }
  };

  const handleFileDeleted = (fileId: string) => {
    // File list component handles the removal
    // This could be used for additional actions if needed
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center">
              <FileText className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Document & SOP Manager</h1>
              <p className="text-gray-600">
                Upload and manage your documents and Standard Operating Procedures (SOPs) for AI-powered search and retrieval
              </p>
            </div>
          </div>

          {/* Success Message */}
          {showSuccessMessage && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <div className="flex items-center gap-2 text-green-800">
                <AlertCircle className="w-5 h-5" />
                <span className="font-medium">Files uploaded successfully!</span>
                <span className="text-green-600">
                  Your files are being processed and will be searchable in the chat soon.
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Feature Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card variant="bordered">
            <CardContent className="p-6 text-center">
              <Upload className="w-8 h-8 mx-auto mb-3 text-blue-500" />
              <h3 className="text-lg font-semibold mb-2">Easy Upload</h3>
              <p className="text-gray-600 text-sm">
                Upload documents and configure them as SOPs with version control and metadata.
              </p>
            </CardContent>
          </Card>

          <Card variant="bordered">
            <CardContent className="p-6 text-center">
              <Search className="w-8 h-8 mx-auto mb-3 text-green-500" />
              <h3 className="text-lg font-semibold mb-2">SOP Management</h3>
              <p className="text-gray-600 text-sm">
                Organize SOPs by category, region, and status with advanced filtering and bulk operations.
              </p>
            </CardContent>
          </Card>

          <Card variant="bordered">
            <CardContent className="p-6 text-center">
              <AlertCircle className="w-8 h-8 mx-auto mb-3 text-orange-500" />
              <h3 className="text-lg font-semibold mb-2">Compliance Tracking</h3>
              <p className="text-gray-600 text-sm">
                Track SOP expiry dates, effective dates, and approval status for compliance monitoring.
              </p>
            </CardContent>
          </Card>

          <Card variant="bordered">
            <CardContent className="p-6 text-center">
              <FileText className="w-8 h-8 mx-auto mb-3 text-purple-500" />
              <h3 className="text-lg font-semibold mb-2">AI Integration</h3>
              <p className="text-gray-600 text-sm">
                SOPs are instantly searchable through semantic AI search in the chat interface.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          {/* Upload Section */}
          <div>
            <div className="mb-4">
              <h2 className="text-xl font-semibold text-gray-900 mb-2">
                Upload Documents & SOPs
              </h2>
              <p className="text-gray-600">
                Add documents to your knowledge base. Configure SOPs with version control, categories, regions, and compliance tracking.
              </p>
            </div>
            <FileUpload 
              onUploadComplete={handleUploadComplete}
              maxFiles={5}
              maxSize={10 * 1024 * 1024} // 10MB
            />
          </div>

          {/* File List Section */}
          <div>
            <div className="mb-4">
              <h2 className="text-xl font-semibold text-gray-900 mb-2">
                Document & SOP Library
              </h2>
              <p className="text-gray-600">
                View, filter, and manage your documents and SOPs. Track compliance, manage versions, and use advanced filtering for SOPs.
              </p>
            </div>
            <FileList 
              refreshTrigger={refreshTrigger}
              onFileDeleted={handleFileDeleted}
            />
          </div>
        </div>

        {/* Usage Guidelines */}
        <Card variant="bordered" className="mt-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-blue-600" />
              Usage Guidelines
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <h4 className="font-semibold mb-2 text-gray-900">File Requirements</h4>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• Maximum file size: 10MB per file</li>
                  <li>• Maximum files per upload: 5 files</li>
                  <li>• Supported formats: PDF, DOCX, TXT, MD, CSV</li>
                  <li>• Files are automatically processed and indexed</li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-2 text-gray-900">SOP Management</h4>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• Configure version numbers for proper tracking</li>
                  <li>• Set appropriate categories and regions</li>
                  <li>• Monitor expiry dates for compliance</li>
                  <li>• Use bulk operations for efficient management</li>
                </ul>
              </div>
              <div>
                <h4 className="font-semibold mb-2 text-gray-900">Best Practices</h4>
                <ul className="text-sm text-gray-600 space-y-1">
                  <li>• Use descriptive file names for better organization</li>
                  <li>• Set effective dates for SOP version control</li>
                  <li>• Regular review of SOP status and expiry</li>
                  <li>• Delete outdated SOPs to maintain accuracy</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}