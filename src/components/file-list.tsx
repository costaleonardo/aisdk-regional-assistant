'use client';

import { useState, useEffect } from 'react';
import { FileText, File, Trash2, Search, Filter, Calendar, HardDrive, Settings, CheckSquare, Square } from 'lucide-react';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Input } from './ui/input';
import { Badge } from './ui/badge';

interface SOPMetadata {
  id?: number;
  version: string;
  category: string;
  region: string;
  effective_date: string;
  expiry_date?: string | null;
  is_active?: boolean;
  approval_status: 'approved' | 'draft' | 'review';
}

interface FileDocument {
  id: string;
  file_name: string;
  file_type: string;
  file_size: number;
  source_type: string;
  metadata: any;
  created_at: string;
  chunk_count?: number;
  // SOP-specific fields
  sop_id?: number;
  sop_version?: string;
  sop_category?: string;
  sop_region?: string;
  sop_effective_date?: string;
  sop_expiry_date?: string | null;
  sop_is_active?: boolean;
  sop_approval_status?: 'approved' | 'draft' | 'review';
}

interface FileListProps {
  onFileDeleted?: (fileId: string) => void;
  refreshTrigger?: number;
}

export default function FileList({ onFileDeleted, refreshTrigger }: FileListProps) {
  const [files, setFiles] = useState<FileDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'name' | 'date' | 'size'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [deleting, setDeleting] = useState<string | null>(null);
  
  // SOP filtering state
  const [showSOPFilters, setShowSOPFilters] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedRegion, setSelectedRegion] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [sopOnly, setSOPOnly] = useState(false);
  
  // Bulk operations
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());

  // Helper functions
  const toggleFileSelection = (fileId: string) => {
    setSelectedFiles(prev => {
      const newSet = new Set(prev);
      if (newSet.has(fileId)) {
        newSet.delete(fileId);
      } else {
        newSet.add(fileId);
      }
      return newSet;
    });
  };

  const selectAllFiles = () => {
    const allFileIds = filteredAndSortedFiles.map(file => file.id);
    setSelectedFiles(new Set(allFileIds));
  };

  const clearSelection = () => {
    setSelectedFiles(new Set());
  };

  const getSOPStatus = (file: FileDocument) => {
    if (!file.sop_id) return null;
    
    const today = new Date();
    const effectiveDate = file.sop_effective_date ? new Date(file.sop_effective_date) : null;
    const expiryDate = file.sop_expiry_date ? new Date(file.sop_expiry_date) : null;
    
    if (!effectiveDate || effectiveDate > today) {
      return 'not_effective';
    }
    
    if (expiryDate && expiryDate <= today) {
      return 'expired';
    }
    
    if (expiryDate) {
      const daysUntilExpiry = Math.ceil((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      if (daysUntilExpiry <= 30) {
        return 'expiring_soon';
      }
    }
    
    return 'active';
  };

  const fetchFiles = async () => {
    try {
      setLoading(true);
      // Add timestamp to prevent caching
      const response = await fetch(`/api/files?t=${Date.now()}`, {
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0'
        }
      });
      if (response.ok) {
        const data = await response.json();
        console.log('Fetched files:', data.files?.length || 0, 'files');
        setFiles(data.files || []);
      } else {
        console.error('Failed to fetch files');
      }
    } catch (error) {
      console.error('Error fetching files:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();
  }, [refreshTrigger]);

  const handleDeleteFile = async (fileId: string, fileName: string) => {
    if (!confirm(`Are you sure you want to delete "${fileName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      setDeleting(fileId);
      const response = await fetch(`/api/files/${fileId}`, {
        method: 'DELETE',
        headers: {
          'Cache-Control': 'no-cache',
        }
      });

      if (response.ok) {
        // Remove from local state immediately
        setFiles(prev => prev.filter(file => file.id !== fileId));
        
        // Also trigger a full refresh to ensure consistency
        setTimeout(() => {
          fetchFiles();
        }, 500);
        
        if (onFileDeleted) {
          onFileDeleted(fileId);
        }
      } else {
        const error = await response.json();
        alert(`Failed to delete file: ${error.error}`);
        // Refresh the list to ensure we have the latest state
        fetchFiles();
      }
    } catch (error) {
      console.error('Error deleting file:', error);
      alert('Failed to delete file. Please try again.');
      // Refresh the list to ensure we have the latest state
      fetchFiles();
    } finally {
      setDeleting(null);
    }
  };

  const formatFileSize = (bytes: number | null | undefined) => {
    if (!bytes || bytes === 0) return '0 Bytes';
    if (isNaN(Number(bytes))) return 'Unknown size';
    const numBytes = Number(bytes);
    if (numBytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(numBytes) / Math.log(k));
    return parseFloat((numBytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const formatDate = (dateString: string | null | undefined, format?: string) => {
    if (!dateString) return 'Unknown date';
    try {
      const date = new Date(dateString);
      if (format === 'MMM dd, yyyy') {
        return date.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric'
        });
      }
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (error) {
      return 'Invalid date';
    }
  };

  const getFileIcon = (fileType: string | null | undefined) => {
    if (!fileType) return '📄';
    const type = fileType.toLowerCase();
    if (type.includes('pdf')) return '📄';
    if (type.includes('word') || type.includes('docx')) return '📝';
    if (type.includes('text') || type.includes('txt')) return '📋';
    if (type.includes('csv')) return '📊';
    if (type.includes('markdown') || type.includes('md')) return '📝';
    return '📄';
  };

  const getFileTypeColor = (fileType: string | null | undefined) => {
    if (!fileType) return 'bg-gray-100 text-gray-800';
    const type = fileType.toLowerCase();
    if (type.includes('pdf')) return 'bg-red-100 text-red-800';
    if (type.includes('word') || type.includes('docx')) return 'bg-blue-100 text-blue-800';
    if (type.includes('text') || type.includes('txt')) return 'bg-gray-100 text-gray-800';
    if (type.includes('csv')) return 'bg-green-100 text-green-800';
    if (type.includes('markdown') || type.includes('md')) return 'bg-purple-100 text-purple-800';
    return 'bg-gray-100 text-gray-800';
  };

  // Filter and sort files
  const filteredAndSortedFiles = files
    .filter(file => {
      const matchesSearch = file.file_name.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesType = selectedType === 'all' || file.file_type.includes(selectedType);
      
      // SOP-specific filters
      if (sopOnly && !file.sop_id) return false;
      
      const matchesCategory = selectedCategory === 'all' || file.sop_category === selectedCategory;
      const matchesRegion = selectedRegion === 'all' || file.sop_region === selectedRegion;
      
      let matchesStatus = true;
      if (selectedStatus !== 'all') {
        const sopStatus = getSOPStatus(file);
        matchesStatus = sopStatus === selectedStatus;
      }
      
      return matchesSearch && matchesType && matchesCategory && matchesRegion && matchesStatus;
    })
    .sort((a, b) => {
      let comparison = 0;
      
      switch (sortBy) {
        case 'name':
          comparison = a.file_name.localeCompare(b.file_name);
          break;
        case 'date':
          comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
        case 'size':
          comparison = a.file_size - b.file_size;
          break;
      }
      
      return sortOrder === 'desc' ? -comparison : comparison;
    });

  const fileTypes = Array.from(new Set(files.map(file => {
    if (file.file_type?.includes('pdf')) return 'pdf';
    if (file.file_type?.includes('word') || file.file_type?.includes('docx')) return 'docx';
    if (file.file_type?.includes('text')) return 'text';
    if (file.file_type?.includes('csv')) return 'csv';
    if (file.file_type?.includes('markdown')) return 'markdown';
    return 'other';
  }))).filter(Boolean);

  const totalFiles = files.length;
  const totalSize = files.reduce((sum, file) => sum + (file.file_size || 0), 0);
  
  // SOP statistics
  const sopFiles = files.filter(file => file.sop_id);
  const activeSops = sopFiles.filter(file => getSOPStatus(file) === 'active');
  const expiringSoonSops = sopFiles.filter(file => getSOPStatus(file) === 'expiring_soon');
  const expiredSops = sopFiles.filter(file => getSOPStatus(file) === 'expired');
  
  const sopCategories = Array.from(new Set(sopFiles.map(file => file.sop_category).filter(Boolean)));
  const sopRegions = Array.from(new Set(sopFiles.map(file => file.sop_region).filter(Boolean)));

  if (loading) {
    return (
      <Card variant="bordered">
        <CardContent className="p-8">
          <div className="flex items-center justify-center">
            <div className="animate-pulse text-gray-500">Loading files...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* File Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card variant="bordered">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Files</p>
                <p className="text-2xl font-bold text-gray-900">{totalFiles}</p>
              </div>
              <FileText className="w-8 h-8 text-blue-500" />
            </div>
          </CardContent>
        </Card>

        <Card variant="bordered">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Storage Used</p>
                <p className="text-2xl font-bold text-gray-900">{formatFileSize(totalSize)}</p>
              </div>
              <HardDrive className="w-8 h-8 text-green-500" />
            </div>
          </CardContent>
        </Card>

        <Card variant="bordered">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">SOPs</p>
                <p className="text-2xl font-bold text-gray-900">{sopFiles.length}</p>
                {sopFiles.length > 0 && (
                  <div className="flex gap-2 mt-1">
                    <Badge variant="success" size="sm">{activeSops.length} Active</Badge>
                    {expiringSoonSops.length > 0 && (
                      <Badge variant="warning" size="sm">{expiringSoonSops.length} Expiring</Badge>
                    )}
                    {expiredSops.length > 0 && (
                      <Badge variant="error" size="sm">{expiredSops.length} Expired</Badge>
                    )}
                  </div>
                )}
              </div>
              <Settings className="w-8 h-8 text-purple-500" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters and Search */}
      <Card variant="bordered">
        <CardHeader>
          <CardTitle>Your Files</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col md:flex-row gap-4 mb-6">
            {/* Search */}
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-3 w-4 h-4 text-gray-400" />
              <Input
                placeholder="Search files..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Type Filter */}
            <select
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg bg-white text-sm"
            >
              <option value="all">All Types</option>
              <option value="pdf">PDF</option>
              <option value="docx">Word Documents</option>
              <option value="text">Text Files</option>
              <option value="csv">CSV Files</option>
              <option value="markdown">Markdown</option>
            </select>

            {/* Sort Options */}
            <div className="flex gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'name' | 'date' | 'size')}
                className="px-3 py-2 border border-gray-300 rounded-lg bg-white text-sm"
              >
                <option value="date">Sort by Date</option>
                <option value="name">Sort by Name</option>
                <option value="size">Sort by Size</option>
              </select>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                className="px-3"
              >
                {sortOrder === 'desc' ? '↓' : '↑'}
              </Button>
            </div>
            
            {/* SOP Filters Toggle */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowSOPFilters(!showSOPFilters)}
              className="flex items-center gap-2"
            >
              <Filter className="w-4 h-4" />
              {showSOPFilters ? 'Hide SOP Filters' : 'SOP Filters'}
            </Button>
          </div>

          {/* SOP Filters */}
          {showSOPFilters && (
            <div className="mb-6 p-4 bg-blue-50 rounded-lg border border-blue-200">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
                {/* SOP Only Toggle */}
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="sop-only"
                    checked={sopOnly}
                    onChange={(e) => setSOPOnly(e.target.checked)}
                    className="rounded border-gray-300"
                  />
                  <label htmlFor="sop-only" className="text-sm font-medium">
                    SOPs Only
                  </label>
                </div>

                {/* Category Filter */}
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                  disabled={!sopOnly && sopFiles.length === 0}
                >
                  <option value="all">All Categories</option>
                  {sopCategories.map(category => (
                    <option key={category} value={category}>{category}</option>
                  ))}
                </select>

                {/* Region Filter */}
                <select
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                  disabled={!sopOnly && sopFiles.length === 0}
                >
                  <option value="all">All Regions</option>
                  {sopRegions.map(region => (
                    <option key={region} value={region}>{region}</option>
                  ))}
                </select>

                {/* Status Filter */}
                <select
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg bg-white text-sm"
                  disabled={!sopOnly && sopFiles.length === 0}
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="expiring_soon">Expiring Soon</option>
                  <option value="expired">Expired</option>
                  <option value="not_effective">Not Yet Effective</option>
                </select>
              </div>

              {/* Bulk Operations */}
              <div className="flex items-center justify-between pt-4 border-t border-blue-300">
                <div className="flex items-center gap-4">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setBulkMode(!bulkMode)}
                  >
                    {bulkMode ? 'Exit Bulk Mode' : 'Bulk Operations'}
                  </Button>
                  
                  {bulkMode && (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={selectAllFiles}
                      >
                        Select All
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={clearSelection}
                      >
                        Clear Selection
                      </Button>
                    </>
                  )}
                </div>
                
                {selectedFiles.size > 0 && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-blue-700">
                      {selectedFiles.size} file{selectedFiles.size !== 1 ? 's' : ''} selected
                    </span>
                    <Button size="sm" variant="secondary">
                      Delete Selected
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* File List */}
          {filteredAndSortedFiles.length === 0 ? (
            <div className="text-center py-12">
              <FileText className="w-16 h-16 mx-auto text-gray-300 mb-4" />
              <p className="text-lg font-medium text-gray-900 mb-2">
                {files.length === 0 ? 'No files uploaded yet' : 'No files match your search'}
              </p>
              <p className="text-gray-600">
                {files.length === 0 
                  ? 'Upload your first file to get started'
                  : 'Try adjusting your search or filters'
                }
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAndSortedFiles.map((file) => {
                const sopStatus = getSOPStatus(file);
                const isSelected = selectedFiles.has(file.id);
                
                return (
                  <div
                    key={file.id}
                    className={`flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors ${
                      isSelected ? 'ring-2 ring-blue-500 bg-blue-50' : ''
                    }`}
                  >
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      {/* Bulk selection checkbox */}
                      {bulkMode && (
                        <div className="flex-shrink-0">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleFileSelection(file.id)}
                            className="rounded border-gray-300"
                          />
                        </div>
                      )}
                      
                      <div className="text-2xl flex-shrink-0">
                        {getFileIcon(file.file_type)}
                      </div>
                      
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-1">
                          <h3 className="font-medium text-gray-900 truncate">
                            {file.file_name}
                          </h3>
                          
                          {/* File type badge */}
                          <span className={`px-2 py-1 text-xs rounded-full font-medium ${getFileTypeColor(file.file_type)}`}>
                            {file.file_type?.toUpperCase() || 'UNKNOWN'}
                          </span>
                          
                          {/* SOP Version Badge */}
                          {file.sop_id && file.sop_version && (
                            <Badge variant="sop" size="sm">
                              SOP v{file.sop_version}
                            </Badge>
                          )}
                        </div>
                        
                        {/* SOP metadata badges */}
                        {file.sop_id && (
                          <div className="flex flex-wrap items-center gap-1 mb-2">
                            {file.sop_category && (
                              <Badge variant="default" size="sm">
                                {file.sop_category}
                              </Badge>
                            )}
                            {file.sop_region && (
                              <Badge variant="secondary" size="sm">
                                {file.sop_region}
                              </Badge>
                            )}
                            {file.sop_approval_status && (
                              <Badge 
                                variant={file.sop_approval_status === 'approved' ? 'success' : 'warning'} 
                                size="sm"
                              >
                                {file.sop_approval_status}
                              </Badge>
                            )}
                            {sopStatus && (
                              <Badge 
                                variant={
                                  sopStatus === 'active' ? 'success' : 
                                  sopStatus === 'expiring_soon' ? 'warning' : 'error'
                                } 
                                size="sm"
                              >
                                {sopStatus === 'expiring_soon' ? 'Expiring Soon' :
                                 sopStatus === 'not_effective' ? 'Not Effective' :
                                 sopStatus.charAt(0).toUpperCase() + sopStatus.slice(1)}
                              </Badge>
                            )}
                          </div>
                        )}
                        
                        <div className="flex items-center gap-4 text-sm text-gray-500">
                          <span className="flex items-center gap-1">
                            <HardDrive className="w-3 h-3" />
                            {formatFileSize(file.file_size)}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {formatDate(file.created_at)}
                          </span>
                          {file.chunk_count && (
                            <span>
                              {file.chunk_count} chunks
                            </span>
                          )}
                          {/* SOP effective date */}
                          {file.sop_effective_date && (
                            <span className="flex items-center gap-1">
                              <Settings className="w-3 h-3" />
                              Effective: {formatDate(file.sop_effective_date, 'MMM dd, yyyy')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDeleteFile(file.id, file.file_name)}
                        disabled={deleting === file.id}
                        className="text-gray-400 hover:text-red-500"
                      >
                        {deleting === file.id ? (
                          <div className="w-4 h-4 animate-pulse">...</div>
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}