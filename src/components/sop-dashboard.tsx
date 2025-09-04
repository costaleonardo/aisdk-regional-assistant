'use client';

import { useState, useEffect } from 'react';
import { 
  FileText, 
  TrendingUp, 
  AlertTriangle, 
  Calendar, 
  Search, 
  Download,
  Filter,
  Users,
  Clock,
  CheckCircle2,
  XCircle,
  FileX,
  PenTool
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Button } from './ui/button';

interface DashboardMetrics {
  totalSOPs: number;
  activeSOPs: number;
  expiredSOPs: number;
  draftSOPs: number;
}

interface CategoryData {
  category: string;
  total: number;
  active: number;
}

interface RegionData {
  region: string;
  total: number;
  active: number;
}

interface RecentUpdate {
  id: number;
  version: string;
  category: string;
  region: string;
  title: string;
  fileName: string;
  effectiveDate: string;
  approvalStatus: string;
  updatedAt: string;
}

interface ExpiringSOP {
  id: number;
  version: string;
  category: string;
  region: string;
  title: string;
  fileName: string;
  expiryDate: string;
  daysUntilExpiry: number;
}

interface MostReferenced {
  sopId: number;
  version: string;
  category: string;
  region: string;
  referenceCount: number;
  uniqueConversations: number;
  lastReferenced: string;
}

interface EscalationStats {
  total: number;
  pending: number;
  weekly: number;
}

interface DashboardData {
  metrics: DashboardMetrics;
  sopsByCategory: CategoryData[];
  sopsByRegion: RegionData[];
  recentUpdates: RecentUpdate[];
  expiringSoon: ExpiringSOP[];
  mostReferenced: MostReferenced[];
  escalationStats: EscalationStats;
}

export default function SOPDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedRegion, setSelectedRegion] = useState('all');

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/sop/dashboard');
      if (!response.ok) {
        throw new Error('Failed to fetch dashboard data');
      }
      const dashboardData = await response.json();
      setData(dashboardData);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  const exportToCSV = async (type: 'all' | 'categories' | 'regions') => {
    if (!data) return;

    let csvContent = '';
    let filename = '';

    switch (type) {
      case 'categories':
        csvContent = 'Category,Total SOPs,Active SOPs\n' +
          data.sopsByCategory.map(item => `${item.category},${item.total},${item.active}`).join('\n');
        filename = 'sop-categories.csv';
        break;
      case 'regions':
        csvContent = 'Region,Total SOPs,Active SOPs\n' +
          data.sopsByRegion.map(item => `${item.region},${item.total},${item.active}`).join('\n');
        filename = 'sop-regions.csv';
        break;
      case 'all':
      default:
        csvContent = 'ID,Version,Category,Region,Title,Status,Updated\n' +
          data.recentUpdates.map(item => 
            `${item.id},${item.version},"${item.category}","${item.region}","${item.title}",${item.approvalStatus},${item.updatedAt}`
          ).join('\n');
        filename = 'sop-recent-updates.csv';
        break;
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const getExpiryUrgency = (days: number) => {
    if (days <= 7) return 'critical';
    if (days <= 14) return 'warning';
    return 'info';
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'approved': return 'bg-green-100 text-green-800';
      case 'draft': return 'bg-yellow-100 text-yellow-800';
      case 'review': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  if (loading) {
    return (
      <div className="w-full min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="animate-pulse">
            <div className="h-8 bg-gray-300 rounded w-1/4 mb-8"></div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              {[1, 2, 3, 4].map(i => (
                <div key={i} className="h-32 bg-gray-300 rounded-lg"></div>
              ))}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="h-96 bg-gray-300 rounded-lg"></div>
              <div className="h-96 bg-gray-300 rounded-lg"></div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          <Card className="border-red-200 bg-red-50">
            <CardContent className="pt-6">
              <div className="flex items-center space-x-2 text-red-800">
                <XCircle className="w-5 h-5" />
                <span>Failed to load dashboard: {error}</span>
              </div>
              <Button 
                onClick={fetchDashboardData}
                className="mt-4 bg-red-600 hover:bg-red-700"
              >
                Retry
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="w-full min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-blue-600 rounded-lg flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold text-gray-900">SOP Dashboard</h1>
                <p className="text-gray-600">Overview of Standard Operating Procedures and analytics</p>
              </div>
            </div>
            <div className="flex space-x-2">
              <Button
                onClick={() => exportToCSV('all')}
                variant="outline"
                className="flex items-center space-x-2"
              >
                <Download className="w-4 h-4" />
                <span>Export</span>
              </Button>
              <Button
                onClick={fetchDashboardData}
                variant="outline"
                className="flex items-center space-x-2"
              >
                <Calendar className="w-4 h-4" />
                <span>Refresh</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="border-blue-200">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Total SOPs</p>
                  <p className="text-3xl font-bold text-blue-600">{data.metrics.totalSOPs}</p>
                </div>
                <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                  <FileText className="w-6 h-6 text-blue-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-green-200">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Active SOPs</p>
                  <p className="text-3xl font-bold text-green-600">{data.metrics.activeSOPs}</p>
                </div>
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6 text-green-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-red-200">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Expired SOPs</p>
                  <p className="text-3xl font-bold text-red-600">{data.metrics.expiredSOPs}</p>
                </div>
                <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                  <FileX className="w-6 h-6 text-red-600" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-yellow-200">
            <CardContent className="pt-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">Draft SOPs</p>
                  <p className="text-3xl font-bold text-yellow-600">{data.metrics.draftSOPs}</p>
                </div>
                <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
                  <PenTool className="w-6 h-6 text-yellow-600" />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Search and Filters */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <Search className="w-5 h-5" />
              <span>Search & Filter</span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder="Search SOPs..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="all">All Categories</option>
                {data.sopsByCategory.map(cat => (
                  <option key={cat.category} value={cat.category}>{cat.category}</option>
                ))}
              </select>
              <select
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="all">All Regions</option>
                {data.sopsByRegion.map(region => (
                  <option key={region.region} value={region.region}>{region.region}</option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Charts Section */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* SOPs by Category */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>SOPs by Category</CardTitle>
              <Button
                onClick={() => exportToCSV('categories')}
                variant="outline"
                size="sm"
                className="flex items-center space-x-1"
              >
                <Download className="w-3 h-3" />
                <span>Export</span>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {data.sopsByCategory.map((item, index) => (
                  <div key={item.category} className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-gray-900">{item.category}</span>
                        <span className="text-sm text-gray-500">{item.active}/{item.total}</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-blue-600 h-2 rounded-full" 
                          style={{ width: `${data.metrics.totalSOPs > 0 ? (item.total / data.metrics.totalSOPs) * 100 : 0}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* SOPs by Region */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>SOPs by Region</CardTitle>
              <Button
                onClick={() => exportToCSV('regions')}
                variant="outline"
                size="sm"
                className="flex items-center space-x-1"
              >
                <Download className="w-3 h-3" />
                <span>Export</span>
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {data.sopsByRegion.map((item, index) => (
                  <div key={item.region} className="flex items-center justify-between">
                    <div className="flex-1">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-gray-900">{item.region}</span>
                        <span className="text-sm text-gray-500">{item.active}/{item.total}</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div 
                          className="bg-green-600 h-2 rounded-full" 
                          style={{ width: `${data.metrics.totalSOPs > 0 ? (item.total / data.metrics.totalSOPs) * 100 : 0}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Recent Updates and Expiring Soon */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
          {/* Recent Updates */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Clock className="w-5 h-5" />
                <span>Recent Updates</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {data.recentUpdates.map((update) => (
                  <div key={update.id} className="border-l-4 border-blue-500 pl-4 py-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-sm truncate">{update.title}</h4>
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusBadgeColor(update.approvalStatus)}`}>
                        {update.approvalStatus}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600">{update.category} • {update.region}</p>
                    <p className="text-xs text-gray-500">
                      Version {update.version} • {new Date(update.updatedAt).toLocaleDateString()}
                    </p>
                  </div>
                ))}
                {data.recentUpdates.length === 0 && (
                  <p className="text-gray-500 text-center py-8">No recent updates</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Expiring Soon */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5" />
                <span>Expiring Soon</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {data.expiringSoon.map((sop) => {
                  const urgency = getExpiryUrgency(sop.daysUntilExpiry);
                  const urgencyColors = {
                    critical: 'border-red-500 bg-red-50',
                    warning: 'border-yellow-500 bg-yellow-50',
                    info: 'border-blue-500 bg-blue-50'
                  };
                  
                  return (
                    <div key={sop.id} className={`border-l-4 pl-4 py-2 ${urgencyColors[urgency]}`}>
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium text-sm truncate">{sop.title}</h4>
                        <span className="text-xs font-medium text-gray-600">
                          {sop.daysUntilExpiry} days
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">{sop.category} • {sop.region}</p>
                      <p className="text-xs text-gray-500">
                        Version {sop.version} • Expires {new Date(sop.expiryDate).toLocaleDateString()}
                      </p>
                    </div>
                  );
                })}
                {data.expiringSoon.length === 0 && (
                  <p className="text-gray-500 text-center py-8">No SOPs expiring soon</p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Most Referenced and Escalation Stats */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Most Referenced */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Users className="w-5 h-5" />
                <span>Most Referenced SOPs</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {data.mostReferenced.map((sop) => (
                  <div key={sop.sopId} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex-1">
                      <h4 className="font-medium text-sm">{sop.category}</h4>
                      <p className="text-sm text-gray-600">{sop.region} • Version {sop.version}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold text-blue-600">{sop.referenceCount}</p>
                      <p className="text-xs text-gray-500">references</p>
                    </div>
                  </div>
                ))}
                {data.mostReferenced.length === 0 && (
                  <p className="text-gray-500 text-center py-8">No usage data available</p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Escalation Stats */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5" />
                <span>Escalation Statistics</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">Total Escalations</span>
                  <span className="text-2xl font-bold text-gray-900">{data.escalationStats.total}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">Pending</span>
                  <span className="text-2xl font-bold text-red-600">{data.escalationStats.pending}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">This Week</span>
                  <span className="text-2xl font-bold text-yellow-600">{data.escalationStats.weekly}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}