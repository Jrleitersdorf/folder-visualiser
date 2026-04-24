import { Loader2, Upload, FileText, Folder } from "lucide-react";

interface LoadingScreenProps {
  isVisible: boolean;
  message?: string;
  progress?: number;
  details?: {
    currentFile?: string;
    totalFiles?: number;
    processedFiles?: number;
  };
}

export function LoadingScreen({ 
  isVisible, 
  message = "Processing ZIP file...", 
  progress = 0,
  details 
}: LoadingScreenProps) {
  if (!isVisible) return null;

  // Determine the current stage based on progress and message
  const getStage = () => {
    if (progress >= 100) return 'complete';
    if (message.includes('layout') || message.includes('optimization')) return 'layout';
    if (message.includes('ZIP') || message.includes('file')) return 'upload';
    return 'processing';
  };

  const stage = getStage();
  
  const getStageMessage = () => {
    switch (stage) {
      case 'complete':
        return 'Ready! Opening your diagram...';
      case 'layout':
        return message.includes('radial') ? 'Applying radial tree layout...' : 
               message.includes('vertical') ? 'Applying vertical tree layout...' : 
               'Optimizing layout positioning...';
      case 'upload':
        return progress < 20 ? 'Extracting ZIP contents...' :
               progress < 40 ? 'Reading file structure...' :
               progress < 60 ? 'Creating folder hierarchy...' :
               progress < 80 ? 'Establishing connections...' :
               progress < 95 ? 'Applying initial layout...' :
               'Finalizing structure...';
      default:
        return message;
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center z-50" style={{ backgroundColor: 'rgba(0, 0, 0, 0.5)' }}>
      <div className="rounded-lg p-8 shadow-xl max-w-md w-full mx-4" style={{ backgroundColor: 'var(--panel-background)' }}>
        <div className="flex flex-col items-center space-y-4">
          <div className="relative w-16 h-16 flex items-center justify-center">
            {stage === 'complete' ? (
              <div className="relative">
                <Folder className="h-16 w-16 text-green-600" />
                <div className="absolute -top-1 -right-1 w-6 h-6 bg-green-100 rounded-full flex items-center justify-center">
                  <div className="w-3 h-3 bg-green-500 rounded-full animate-pulse"></div>
                </div>
              </div>
            ) : (
              <>
                {stage === 'layout' ? (
                  <div className="relative">
                    <Folder className="h-16 w-16 text-blue-500" />
                    <div className="absolute -bottom-2 -right-2 bg-white rounded-full p-1">
                      <Loader2 className="h-6 w-6 text-blue-600 animate-spin" />
                    </div>
                  </div>
                ) : (
                  <>
                    <Upload className="h-16 w-16 text-blue-500" />
                    <div className="absolute -bottom-2 -right-2 bg-white rounded-full p-1">
                      <Loader2 className="h-6 w-6 text-blue-600 animate-spin" />
                    </div>
                  </>
                )}
              </>
            )}
          </div>
          
          <div className="text-center w-full">
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {stage === 'complete' ? 'Processing Complete!' : 
               stage === 'layout' ? 'Optimizing Layout' : 
               'Processing Upload'}
            </h3>
            <p className="text-gray-600 text-sm truncate max-w-xs" title={getStageMessage()}>
              {getStageMessage()}
            </p>
            
            {details && (
              <div className="mt-2 text-xs text-gray-500 space-y-1">
                {details.totalFiles && (
                  <div className="flex items-center justify-center gap-1">
                    <FileText className="h-3 w-3" />
                    <span>
                      {details.processedFiles || 0} / {details.totalFiles} entries
                    </span>
                  </div>
                )}
                {details.currentFile && (
                  <p className="truncate max-w-xs" title={details.currentFile}>
                    Current: {details.currentFile}
                  </p>
                )}
              </div>
            )}
            
            <div className="mt-4">
              <div className="bg-gray-200 rounded-full h-2 w-64 relative overflow-hidden">
                <div 
                  className={`h-2 rounded-full transition-all duration-300 ease-out ${
                    stage === 'complete' ? 'bg-green-500' : 'bg-blue-500'
                  }`}
                  style={{ width: `${Math.min(Math.max(progress, 0), 100)}%` }}
                />
                {stage === 'complete' && (
                  <div className="absolute inset-0 bg-green-100 rounded-full animate-pulse"></div>
                )}
              </div>
              <div className="flex justify-between text-xs text-gray-500 mt-1">
                <span>{Math.round(progress)}%</span>
                <span>
                  {stage === 'complete' ? 'Complete!' :
                   stage === 'layout' ? 'Layouting...' :
                   progress < 20 ? 'Extracting...' :
                   progress < 40 ? 'Reading...' :
                   progress < 60 ? 'Building...' :
                   progress < 80 ? 'Connecting...' :
                   progress < 95 ? 'Positioning...' : 'Finalizing...'}
                </span>
              </div>
              
              {/* Advanced processing indicators for layout optimization */}
              {message?.includes('optimization') && (
                <div className="mt-3 p-2 bg-blue-50 rounded text-xs">
                  <div className="text-blue-800 space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-pulse"></div>
                      <span>Analyzing folder hierarchy patterns</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 bg-green-500 rounded-full"></div>
                      <span>Applying perceptual scaling algorithms</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="w-1.5 h-1.5 bg-yellow-500 rounded-full animate-pulse"></div>
                      <span>Optimizing radial positioning</span>
                    </div>
                  </div>
                </div>
              )}
              
              {message?.includes('layout') && !message?.includes('optimization') && (
                <div className="mt-2 text-xs text-gray-400">
                  <p>• Calculating adaptive folder sizes</p>
                  <p>• Ensuring consistent proportions</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}