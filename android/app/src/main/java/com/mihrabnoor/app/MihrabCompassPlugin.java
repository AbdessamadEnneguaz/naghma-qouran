package com.mihrabnoor.app;

import android.content.Context;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.view.Display;
import android.view.Surface;
import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "MihrabCompass")
public class MihrabCompassPlugin extends Plugin implements SensorEventListener {

    private SensorManager sensorManager;
    private Sensor rotationSensor;
    private Sensor accelSensor;
    private Sensor magnetSensor;

    private final float[] rotationMatrix = new float[9];
    private final float[] remappedMatrix = new float[9];
    private final float[] orientationAngles = new float[3];
    private final float[] lastAccel = new float[3];
    private final float[] lastMagnet = new float[3];
    private boolean hasAccel = false;
    private boolean hasMagnet = false;
    private boolean listening = false;
    private int currentAccuracy = SensorManager.SENSOR_STATUS_ACCURACY_MEDIUM;
    private long lastEmitMs = 0L;

    @Override
    public void load() {
        sensorManager = (SensorManager) getContext().getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) {
            rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            accelSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            magnetSensor = sensorManager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
        }
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (sensorManager == null) {
            JSObject res = new JSObject();
            res.put("supported", false);
            call.resolve(res);
            return;
        }

        boolean supported = rotationSensor != null || (accelSensor != null && magnetSensor != null);
        if (!supported) {
            JSObject res = new JSObject();
            res.put("supported", false);
            call.resolve(res);
            return;
        }

        if (!listening) {
            if (rotationSensor != null) {
                sensorManager.registerListener(this, rotationSensor, SensorManager.SENSOR_DELAY_UI);
            } else {
                sensorManager.registerListener(this, accelSensor, SensorManager.SENSOR_DELAY_UI);
                sensorManager.registerListener(this, magnetSensor, SensorManager.SENSOR_DELAY_UI);
            }
            listening = true;
        }

        JSObject res = new JSObject();
        res.put("supported", true);
        call.resolve(res);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        if (sensorManager != null && listening) {
            sensorManager.unregisterListener(this);
            listening = false;
        }
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        if (sensorManager != null && listening) {
            sensorManager.unregisterListener(this);
            listening = false;
        }
        super.handleOnDestroy();
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        if (sensor == rotationSensor || sensor == magnetSensor) {
            currentAccuracy = accuracy;
        }
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        long now = System.currentTimeMillis();
        if (now - lastEmitMs < 40) return;

        boolean matrixReady = false;
        if (event.sensor.getType() == Sensor.TYPE_ROTATION_VECTOR) {
            SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values);
            matrixReady = true;
        } else if (event.sensor.getType() == Sensor.TYPE_ACCELEROMETER) {
            System.arraycopy(event.values, 0, lastAccel, 0, Math.min(3, event.values.length));
            hasAccel = true;
            if (hasMagnet) {
                matrixReady = SensorManager.getRotationMatrix(rotationMatrix, null, lastAccel, lastMagnet);
            }
        } else if (event.sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD) {
            System.arraycopy(event.values, 0, lastMagnet, 0, Math.min(3, event.values.length));
            hasMagnet = true;
            if (hasAccel) {
                matrixReady = SensorManager.getRotationMatrix(rotationMatrix, null, lastAccel, lastMagnet);
            }
        }

        if (!matrixReady) return;

        int screenRotation = getDisplayRotation();
        int axisX = SensorManager.AXIS_X;
        int axisY = SensorManager.AXIS_Y;

        if (screenRotation == Surface.ROTATION_90) {
            axisX = SensorManager.AXIS_Y;
            axisY = SensorManager.AXIS_MINUS_X;
        } else if (screenRotation == Surface.ROTATION_180) {
            axisX = SensorManager.AXIS_MINUS_X;
            axisY = SensorManager.AXIS_MINUS_Y;
        } else if (screenRotation == Surface.ROTATION_270) {
            axisX = SensorManager.AXIS_MINUS_Y;
            axisY = SensorManager.AXIS_X;
        }

        SensorManager.remapCoordinateSystem(rotationMatrix, axisX, axisY, remappedMatrix);
        SensorManager.getOrientation(remappedMatrix, orientationAngles);

        double azimuthDeg = Math.toDegrees(orientationAngles[0]);
        double normalizedHeading = ((azimuthDeg % 360.0) + 360.0) % 360.0;

        lastEmitMs = now;
        JSObject payload = new JSObject();
        payload.put("heading", normalizedHeading);
        payload.put("accuracy", mapAccuracy(currentAccuracy));
        notifyListeners("heading", payload);
    }

    @SuppressWarnings("deprecation")
    private int getDisplayRotation() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R && getActivity() != null && getActivity().getDisplay() != null) {
                return getActivity().getDisplay().getRotation();
            }
            WindowManager wm = (WindowManager) getContext().getSystemService(Context.WINDOW_SERVICE);
            if (wm != null) {
                Display display = wm.getDefaultDisplay();
                if (display != null) return display.getRotation();
            }
        } catch (Exception ignored) {
        }
        return Surface.ROTATION_0;
    }

    private String mapAccuracy(int accuracy) {
        switch (accuracy) {
            case SensorManager.SENSOR_STATUS_ACCURACY_HIGH:
                return "high";
            case SensorManager.SENSOR_STATUS_ACCURACY_MEDIUM:
                return "medium";
            case SensorManager.SENSOR_STATUS_ACCURACY_LOW:
                return "low";
            default:
                return "uncalibrated";
        }
    }
}
