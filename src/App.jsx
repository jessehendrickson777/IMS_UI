import React, { useState } from 'react';
import SelectionScreen from './components/SelectionScreen.jsx';
import ConfirmationScreen from './components/ConfirmationScreen.jsx';
import ScanDockDoorScreen from './components/ScanDockDoorScreen.jsx';
import ScanTrailerScreen from './components/ScanTrailerScreen.jsx';
import ScanBoxesScreen from './components/ScanBoxesScreen.jsx';

// App stages
// 'selection'       -> user picks an operation type
// 'confirmation'    -> user confirms their choice
// 'scan-dock-door'  -> (Load/Unload only) user scans the dock door barcode
// 'scan-trailer'    -> (Load/Unload only) user scans the trailer barcode
// 'scan-boxes'      -> user scans individual boxes

export default function App() {
  const [stage, setStage] = useState('selection');
  const [operationType, setOperationType] = useState(null); // 'load' | 'unload' | 'tipper'
  const [dockDoorBarcode, setDockDoorBarcode] = useState('');
  const [trailerBarcode, setTrailerBarcode] = useState('');
  const [scannedBoxes, setScannedBoxes] = useState([]);

  const handleOperationSelect = (type) => {
    setOperationType(type);
    setStage('confirmation');
  };

  const handleConfirmYes = () => {
    if (operationType === 'tipper') {
      setScannedBoxes([]);
      setStage('scan-boxes');
    } else {
      setDockDoorBarcode('');
      setTrailerBarcode('');
      setScannedBoxes([]);
      setStage('scan-dock-door');
    }
  };

  const handleConfirmNo = () => {
    setOperationType(null);
    setStage('selection');
  };

  const handleDockDoorScanned = (barcode) => {
    setDockDoorBarcode(barcode);
    setStage('scan-trailer');
  };

  const handleTrailerScanned = (barcode) => {
    setTrailerBarcode(barcode);
    setStage('scan-boxes');
  };

  const handleBoxScanned = (barcode) => {
    setScannedBoxes((prev) => [
      { barcode, timestamp: new Date().toLocaleTimeString() },
      ...prev,
    ]);
  };

  const handleReset = () => {
    setOperationType(null);
    setDockDoorBarcode('');
    setTrailerBarcode('');
    setScannedBoxes([]);
    setStage('selection');
  };

  return (
    <div className="app">
      {stage === 'selection' && (
        <SelectionScreen onSelect={handleOperationSelect} />
      )}
      {stage === 'confirmation' && (
        <ConfirmationScreen
          operationType={operationType}
          onConfirm={handleConfirmYes}
          onBack={handleConfirmNo}
        />
      )}
      {stage === 'scan-dock-door' && (
        <ScanDockDoorScreen
          operationType={operationType}
          onDockDoorScanned={handleDockDoorScanned}
          onBack={() => setStage('selection')}
        />
      )}
      {stage === 'scan-trailer' && (
        <ScanTrailerScreen
          operationType={operationType}
          dockDoorBarcode={dockDoorBarcode}
          onTrailerScanned={handleTrailerScanned}
          onBack={() => setStage('scan-dock-door')}
        />
      )}
      {stage === 'scan-boxes' && (
        <ScanBoxesScreen
          operationType={operationType}
          dockDoorBarcode={dockDoorBarcode}
          trailerBarcode={trailerBarcode}
          scannedBoxes={scannedBoxes}
          onBoxScanned={handleBoxScanned}
          onDone={handleReset}
        />
      )}
    </div>
  );
}
