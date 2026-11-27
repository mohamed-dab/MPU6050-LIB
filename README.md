# MPU6050-LIB — Pilote MPU6050 pour STM32 (HAL)

Bibliothèque C légère pour la centrale inertielle **MPU6050** (accéléromètre + gyroscope 3 axes) sur microcontrôleur STM32, au-dessus de la HAL I2C de ST. Elle gère la configuration du capteur, la lecture des données brutes ou converties en unités physiques, et la calibration de l'accéléromètre et du gyroscope.

Utilisée dans le contrôleur de vol [STMdrone](https://github.com/mohamed-dab/STMdrone).

![MCU](https://img.shields.io/badge/STM32-HAL%20I2C-03234B) ![Langage](https://img.shields.io/badge/C-99-1F3A5F)

---

## Fonctionnalités

- Configuration en une structure : source d'horloge, pleine échelle gyroscope (±250 à ±2000 °/s) et accéléromètre (±2 à ±16 g), filtre passe-bas numérique (DLPF), mode veille.
- Réglage du diviseur de fréquence d'échantillonnage et de la synchronisation externe (FSYNC).
- Lecture des données **brutes** (`int16_t`) ou **mises à l'échelle** (`float`, en mg et en °/s), avec facteur d'échelle choisi automatiquement selon la pleine échelle.
- **Calibration** : correction des offsets de l'accéléromètre (calculés à partir des valeurs min/max mesurées sur chaque axe) et des offsets du gyroscope.

## Utilisation

```c
#include "MD_MPU6050.h"

extern I2C_HandleTypeDef hi2c1;

MPU_ConfigTypeDef cfg;
ScaledData_Def acc, gyr;

MPU6050_Init(&hi2c1);

cfg.ClockSource      = Internal_8MHz;
cfg.Gyro_Full_Scale  = FS_SEL_500;          /* ±500 °/s */
cfg.Accel_Full_Scale = AFS_SEL_4g;          /* ±4 g     */
cfg.CONFIG_DLPF      = DLPF_184A_188G_Hz;
cfg.Sleep_Mode_Bit   = 0;
MPU6050_Config(&cfg);

_Gyro_Cali(gx_offset, gy_offset, gz_offset);  /* offsets mesurés au repos */

while (1)
{
    MPU6050_Get_Accel_Cali(&acc);              /* accélération calibrée (mg) */
    MPU6050_Get_Gyro_Cali(&gyr);               /* vitesse angulaire (°/s)    */
}
```

## API

| Fonction | Rôle |
|---|---|
| `MPU6050_Init(&hi2c)` | associe le bus I2C |
| `MPU6050_Config(&cfg)` | réveille et configure le capteur |
| `MPU6050_Set_SMPRT_DIV` / `MPU6050_Get_SMPRT_DIV` | diviseur de fréquence d'échantillonnage |
| `MPU6050_Set_FSYNC` / `MPU6050_Get_FSYNC` | synchronisation externe |
| `MPU6050_Get_Accel_RawData` / `MPU6050_Get_Gyro_RawData` | données brutes 16 bits |
| `MPU6050_Get_Accel_Scale` / `MPU6050_Get_Gyro_Scale` | données en mg et en °/s |
| `MPU6050_Get_Accel_Cali` / `MPU6050_Get_Gyro_Cali` | données calibrées |
| `_Accel_Cali(...)` / `_Gyro_Cali(...)` | saisie des paramètres de calibration |

## Intégration

1. Copier `MD_MPU6050.c` et `MD_MPU6050.h` dans le projet (par exemple `Core/Src` et `Core/Inc`).
2. Adapter l'include `stm32f4xx_hal.h` dans l'en-tête à la famille de STM32 utilisée.
3. Activer un bus I2C en mode standard ou rapide dans STM32CubeMX.

La bibliothèque reprend et prolonge la structure de la bibliothèque open source **TJ_MPU6050** (calibration du gyroscope, documentation).

## Auteur

**Mohamed DAB** — élève-ingénieur en génie électrique, ENSIT (Tunis).
[LinkedIn](https://www.linkedin.com/in/mohamed-dab-049032384) · [GitHub](https://github.com/mohamed-dab)
