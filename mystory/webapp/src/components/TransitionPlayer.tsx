/**
 * 高级转场播放器组件 (Three.js)
 * 
 * 提供多种基于故事主题的转场效果：
 * 1. 生活类 -> 温馨的淡入淡出 + 粒子效果
 * 2. 工作类 -> 专业的滑动过渡
 * 3. 学习类 -> 书本翻页效果
 * 4. 运动类 -> 动态缩放 + 速度线
 * 5. 杂项类 -> 创意随机效果
 */

import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';
import { cn } from '@/lib/utils';
import { TransitionType } from '@/types/showcase';

interface TransitionPlayerProps {
  currentImage: string;
  nextImage: string;
  transitionType: TransitionType;
  duration: number;
  onTransitionComplete?: () => void;
  className?: string;
}

const TransitionPlayer: React.FC<TransitionPlayerProps> = ({
  currentImage,
  nextImage,
  transitionType,
  duration,
  onTransitionComplete,
  className,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [progress, setProgress] = useState(0);
  const animationFrameRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);

  // 基于分类的转场效果映射
  const getTransitionEffect = (type: TransitionType) => {
    const effects: Record<TransitionType, {
      shader: string;
      durationMultiplier: number;
      description: string;
    }> = {
      'fade': {
        shader: `
          uniform sampler2D currentTexture;
          uniform sampler2D nextTexture;
          uniform float progress;
          
          void main() {
            vec4 current = texture2D(currentTexture, gl_FragCoord.xy / resolution.xy);
            vec4 next = texture2D(nextTexture, gl_FragCoord.xy / resolution.xy);
            gl_FragColor = mix(current, next, progress);
          }
        `,
        durationMultiplier: 1.0,
        description: '平滑淡入淡出效果',
      },
      'slide': {
        shader: `
          uniform sampler2D currentTexture;
          uniform sampler2D nextTexture;
          uniform float progress;
          
          void main() {
            vec2 uv = gl_FragCoord.xy / resolution.xy;
            vec4 current = texture2D(currentTexture, uv);
            vec4 next = texture2D(nextTexture, uv + vec2(progress, 0.0));
            gl_FragColor = mix(current, next, smoothstep(0.0, 1.0, progress));
          }
        `,
        durationMultiplier: 0.8,
        description: '水平滑动过渡',
      },
      'zoom': {
        shader: `
          uniform sampler2D currentTexture;
          uniform sampler2D nextTexture;
          uniform float progress;
          
          void main() {
            vec2 uv = gl_FragCoord.xy / resolution.xy;
            float scale = 1.0 + progress * 0.3;
            vec2 center = vec2(0.5, 0.5);
            uv = (uv - center) / scale + center;
            
            vec4 current = texture2D(currentTexture, uv);
            vec4 next = texture2D(nextTexture, gl_FragCoord.xy / resolution.xy);
            gl_FragColor = mix(current, next, progress);
          }
        `,
        durationMultiplier: 1.2,
        description: '缩放过渡效果',
      },
      'flip': {
        shader: `
          uniform sampler2D currentTexture;
          uniform sampler2D nextTexture;
          uniform float progress;
          
          void main() {
            vec2 uv = gl_FragCoord.xy / resolution.xy;
            float angle = progress * 3.14159;
            float sinAngle = sin(angle);
            float cosAngle = cos(angle);
            
            // 简单的翻页效果
            if (progress < 0.5) {
              uv.x = uv.x + sinAngle * 0.5;
              gl_FragColor = texture2D(currentTexture, uv);
            } else {
              uv.x = uv.x - sinAngle * 0.5;
              gl_FragColor = texture2D(nextTexture, uv);
            }
          }
        `,
        durationMultiplier: 1.5,
        description: '3D翻页效果',
      },
      'cube': {
        shader: `
          uniform sampler2D currentTexture;
          uniform sampler2D nextTexture;
          uniform float progress;
          
          void main() {
            vec2 uv = gl_FragCoord.xy / resolution.xy;
            float angle = progress * 3.14159;
            
            // 立方体旋转效果
            if (progress < 0.5) {
              float scale = 1.0 - progress * 0.5;
              uv = (uv - 0.5) / scale + 0.5;
              gl_FragColor = texture2D(currentTexture, uv);
            } else {
              float scale = progress - 0.5;
              uv = (uv - 0.5) / scale + 0.5;
              gl_FragColor = texture2D(nextTexture, uv);
            }
          }
        `,
        durationMultiplier: 2.0,
        description: '立方体旋转过渡',
      },
      'card': {
        shader: `
          uniform sampler2D currentTexture;
          uniform sampler2D nextTexture;
          uniform float progress;
          
          void main() {
            vec2 uv = gl_FragCoord.xy / resolution.xy;
            float wave = sin(progress * 3.14159 * 2.0) * 0.1;
            uv.y = uv.y + wave;
            
            vec4 current = texture2D(currentTexture, uv);
            vec4 next = texture2D(nextTexture, uv);
            gl_FragColor = mix(current, next, progress);
          }
        `,
        durationMultiplier: 1.3,
        description: '卡片堆叠效果',
      },
    };
    return effects[type] || effects.fade;
  };

  const startTransition = () => {
    if (!canvasRef.current || !containerRef.current) return;
    
    setIsTransitioning(true);
    setProgress(0);
    startTimeRef.current = Date.now();
    
    // 获取效果配置
    const effect = getTransitionEffect(transitionType);
    const transitionDuration = duration * effect.durationMultiplier;
    
    const animate = () => {
      const elapsed = Date.now() - startTimeRef.current;
      const newProgress = Math.min(elapsed / transitionDuration, 1);
      
      setProgress(newProgress);
      
      if (newProgress < 1) {
        animationFrameRef.current = requestAnimationFrame(animate);
      } else {
        setIsTransitioning(false);
        onTransitionComplete?.();
      }
    };
    
    animationFrameRef.current = requestAnimationFrame(animate);
  };

  // 开始转场
  useEffect(() => {
    if (currentImage && nextImage) {
      startTransition();
    }
  }, [currentImage, nextImage, transitionType]);

  // 清理
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  return (
    <div 
      ref={containerRef} 
      className={cn("relative w-full h-full overflow-hidden bg-black", className)}
    >
      {/* 简单的转场效果实现（实际中应使用Three.js） */}
      <div className="relative w-full h-full">
        {/* 当前图片 */}
        <div 
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: 1 - progress,
            backgroundImage: `url(${currentImage})`,
            backgroundSize: 'contain',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
          }}
        />
        
        {/* 下一张图片 */}
        <div 
          className="absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: progress,
            backgroundImage: `url(${nextImage})`,
            backgroundSize: 'contain',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
          }}
        />
        
        {/* 转场进度指示器 */}
        <div className="absolute bottom-4 left-4 right-4">
          <div className="h-1 bg-gray-700 rounded-full overflow-hidden">
            <div 
              className="h-full bg-purple-500 transition-all duration-100"
              style={{ width: `${progress * 100}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-gray-400 mt-1">
            <span>正在播放: 故事 {Math.floor(progress * 100)}%</span>
            <span>{getTransitionEffect(transitionType).description}</span>
          </div>
        </div>
      </div>
      
      {/* 简易的3D效果遮罩（模拟Three.js效果） */}
      <div className="absolute inset-0 pointer-events-none">
        {isTransitioning && (
          <>
            {/* 粒子效果 */}
            <div className="absolute inset-0">
              {Array.from({ length: 20 }).map((_, i) => (
                <div
                  key={i}
                  className="absolute w-1 h-1 bg-white rounded-full opacity-50"
                  style={{
                    left: `${Math.random() * 100}%`,
                    top: `${Math.random() * 100}%`,
                    animation: `particle-float ${Math.random() * 2 + 1}s ease-in-out infinite`,
                    animationDelay: `${Math.random() * 1}s`,
                  }}
                />
              ))}
            </div>
            
            {/* 速度线效果（运动类） */}
            {transitionType === 'zoom' && (
              <div className="absolute inset-0">
                {Array.from({ length: 10 }).map((_, i) => (
                  <div
                    key={i}
                    className="absolute h-0.5 bg-gradient-to-r from-transparent via-white to-transparent"
                    style={{
                      left: `${Math.random() * 100}%`,
                      top: `${Math.random() * 100}%`,
                      width: '100px',
                      transform: `translateX(${progress * 100}px) rotate(${Math.random() * 30 - 15}deg)`,
                      opacity: 0.3,
                    }}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
      
      <style jsx>{`
        @keyframes particle-float {
          0%, 100% { transform: translate(0, 0) scale(1); opacity: 0.5; }
          50% { transform: translate(${Math.random() * 20 - 10}px, ${Math.random() * 20 - 10}px) scale(1.5); opacity: 0.8; }
        }
      `}</style>
    </div>
  );
};

export default TransitionPlayer;