import { HTMLAttributes } from 'react';

// Simple date formatter to avoid external dependencies
function formatDate(date: string | Date, formatStr: string = 'MMM dd, yyyy'): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  
  if (formatStr === 'MMM dd, yyyy') {
    return `${months[d.getMonth()]} ${d.getDate().toString().padStart(2, '0')}, ${d.getFullYear()}`;
  } else if (formatStr === 'MMM dd, yyyy HH:mm') {
    const hours = d.getHours().toString().padStart(2, '0');
    const minutes = d.getMinutes().toString().padStart(2, '0');
    return `${months[d.getMonth()]} ${d.getDate().toString().padStart(2, '0')}, ${d.getFullYear()} ${hours}:${minutes}`;
  }
  return d.toLocaleDateString();
}

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'secondary' | 'success' | 'warning' | 'error' | 'sop';
  size?: 'sm' | 'md';
}

export function Badge({ className = '', variant = 'default', size = 'md', children, ...props }: BadgeProps) {
  const baseClasses = 'inline-flex items-center font-medium rounded-full';
  
  const variantClasses = {
    default: 'bg-gray-100 text-gray-800',
    secondary: 'bg-gray-500 text-white',
    success: 'bg-green-100 text-green-800',
    warning: 'bg-yellow-100 text-yellow-800',
    error: 'bg-red-100 text-red-800',
    sop: 'bg-primary/10 text-primary border border-primary/20'
  };
  
  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2.5 py-1 text-sm'
  };
  
  const classes = `${baseClasses} ${variantClasses[variant]} ${sizeClasses[size]} ${className}`;
  
  return (
    <span className={classes} {...props}>
      {children}
    </span>
  );
}

interface SOPCitationProps {
  version: string;
  category?: string;
  region?: string;
  effectiveDate?: string | Date;
  documentId?: number;
  onViewDocument?: (documentId: number) => void;
  className?: string;
}

export function SOPCitation({ 
  version, 
  category, 
  region, 
  effectiveDate, 
  documentId, 
  onViewDocument, 
  className = '' 
}: SOPCitationProps) {
  const handleViewDocument = () => {
    if (documentId && onViewDocument) {
      onViewDocument(documentId);
    }
  };

  return (
    <div className={`inline-flex items-center space-x-2 p-2 bg-primary/5 rounded-lg border border-primary/20 ${className}`}>
      <Badge variant="sop" size="sm">
        SOP v{version}
      </Badge>
      
      {category && (
        <Badge variant="default" size="sm">
          {category}
        </Badge>
      )}
      
      {region && (
        <Badge variant="secondary" size="sm">
          {region}
        </Badge>
      )}
      
      <div className="flex flex-col text-xs text-primary">
        {effectiveDate && (
          <span>
            Effective: {formatDate(effectiveDate, 'MMM dd, yyyy')}
          </span>
        )}
        
        {documentId && onViewDocument && (
          <button
            onClick={handleViewDocument}
            className="text-primary hover:text-primary-dark underline text-left mt-1"
          >
            View Full Document →
          </button>
        )}
      </div>
    </div>
  );
}

interface EscalationStatusProps {
  status: 'pending' | 'acknowledged' | 'in_progress' | 'resolved' | 'cancelled';
  reason?: string;
  timestamp?: string | Date;
  className?: string;
}

export function EscalationStatus({ status, reason, timestamp, className = '' }: EscalationStatusProps) {
  const statusConfig = {
    pending: { 
      variant: 'warning' as const, 
      label: 'Escalation Pending',
      icon: '⏳'
    },
    acknowledged: { 
      variant: 'default' as const, 
      label: 'Acknowledged',
      icon: '👁️'
    },
    in_progress: { 
      variant: 'secondary' as const, 
      label: 'In Progress',
      icon: '🔄'
    },
    resolved: { 
      variant: 'success' as const, 
      label: 'Resolved',
      icon: '✅'
    },
    cancelled: { 
      variant: 'error' as const, 
      label: 'Cancelled',
      icon: '❌'
    }
  };

  const config = statusConfig[status];

  return (
    <div className={`inline-flex items-start space-x-3 p-3 bg-gray-50 rounded-lg border-l-4 border-orange-400 ${className}`}>
      <div className="flex-shrink-0">
        <Badge variant={config.variant}>
          <span className="mr-1">{config.icon}</span>
          {config.label}
        </Badge>
      </div>
      
      <div className="flex-1 min-w-0">
        {reason && (
          <p className="text-sm text-gray-900 mb-1">
            <span className="font-medium">Reason:</span> {reason}
          </p>
        )}
        
        {timestamp && (
          <p className="text-xs text-gray-500">
            {formatDate(timestamp, 'MMM dd, yyyy HH:mm')}
          </p>
        )}
      </div>
    </div>
  );
}