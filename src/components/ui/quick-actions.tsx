import { Button } from './button';
import { Search, AlertTriangle, CheckCircle2, FileText } from 'lucide-react';

interface QuickActionsProps {
  onViewRelatedSOPs?: () => void;
  onRequestEscalation?: () => void;
  onCheckCompliance?: () => void;
  className?: string;
  disabled?: boolean;
}

export function QuickActions({
  onViewRelatedSOPs,
  onRequestEscalation, 
  onCheckCompliance,
  className = '',
  disabled = false
}: QuickActionsProps) {
  return (
    <div className={`flex flex-wrap gap-2 mt-3 ${className}`}>
      {onViewRelatedSOPs && (
        <Button
          variant="outline"
          size="sm"
          onClick={onViewRelatedSOPs}
          disabled={disabled}
          className="text-xs"
        >
          <Search className="w-3 h-3 mr-1" />
          View Related SOPs
        </Button>
      )}
      
      {onRequestEscalation && (
        <Button
          variant="outline"
          size="sm"
          onClick={onRequestEscalation}
          disabled={disabled}
          className="text-xs text-orange-600 border-orange-300 hover:bg-orange-50"
        >
          <AlertTriangle className="w-3 h-3 mr-1" />
          Request Escalation
        </Button>
      )}
      
      {onCheckCompliance && (
        <Button
          variant="outline"
          size="sm"
          onClick={onCheckCompliance}
          disabled={disabled}
          className="text-xs text-green-600 border-green-300 hover:bg-green-50"
        >
          <CheckCircle2 className="w-3 h-3 mr-1" />
          Check Compliance
        </Button>
      )}
    </div>
  );
}

interface RegionalIndicatorProps {
  region?: string;
  className?: string;
}

export function RegionalIndicator({ region = 'GLOBAL', className = '' }: RegionalIndicatorProps) {
  return (
    <div className={`inline-flex items-center space-x-2 ${className}`}>
      <div className="flex items-center space-x-2 px-3 py-1 bg-white/10 rounded-full">
        <FileText className="w-4 h-4 text-white/70" />
        <span className="text-sm font-medium text-white">
          {region} Region
        </span>
      </div>
    </div>
  );
}