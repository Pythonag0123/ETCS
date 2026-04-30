import React, { createContext, useState, useEffect } from 'react';

export const SettingsContext = createContext();

export const SettingsProvider = ({ children }) => {
  const [scanSpeed, setScanSpeed] = useState(() => {
    return parseInt(localStorage.getItem('scanSpeed')) || 1500;
  });

  const [blinkThreshold, setBlinkThreshold] = useState(() => {
    return parseFloat(localStorage.getItem('blinkThreshold')) || 0.22;
  });

  const [isBlinkCalibrated, setIsBlinkCalibrated] = useState(() => {
    return localStorage.getItem('isBlinkCalibrated') === 'true';
  });

  const [theme, setTheme] = useState(() => {
    return localStorage.getItem('theme') || 'theme-default';
  });

  useEffect(() => {
    localStorage.setItem('scanSpeed', scanSpeed);
  }, [scanSpeed]);

  useEffect(() => {
    localStorage.setItem('blinkThreshold', blinkThreshold);
  }, [blinkThreshold]);

  useEffect(() => {
    localStorage.setItem('isBlinkCalibrated', isBlinkCalibrated);
  }, [isBlinkCalibrated]);

  useEffect(() => {
    localStorage.setItem('theme', theme);
    // Apply theme class to both html and body so CSS vars work everywhere
    document.documentElement.className = theme;
    document.body.className = theme;
  }, [theme]);

  // Apply theme immediately on mount (before first render paint)
  useEffect(() => {
    const saved = localStorage.getItem('theme') || 'theme-default';
    document.documentElement.className = saved;
    document.body.className = saved;
  }, []);

  return (
    <SettingsContext.Provider value={{ 
      scanSpeed, setScanSpeed, 
      blinkThreshold, setBlinkThreshold, 
      isBlinkCalibrated, setIsBlinkCalibrated,
      theme, setTheme 
    }}>
      {children}
    </SettingsContext.Provider>
  );
};