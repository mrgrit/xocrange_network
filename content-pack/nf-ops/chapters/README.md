# NF 네트워크 일상 운영 — 장 색인

| 장 | 제목 | 장의 질문 | 실습(랩) | 새 개념 | 엔진 상태 |
|---|---|---|---|---|---|
| 1 | [설정 파일과 백업·복원](01-config-backup.md) | 장비 설정을 잃었을 때 어디에 남겨 둔 무엇으로 되살리는가? | nf-01a-backup-restore, nf-01b-unsaved-reload (참고 nf-02a) | 플래시·NVRAM, TFTP·FTP 백업, 병합과 교체 | 검증+(nf-01a-backup-restore), 검증+(nf-01b-unsaved-reload), 검증(nf-02a) |
| 2 | [IOS 이미지 관리와 업그레이드](02-ios-upgrade.md) | 이미지를 바꾸다 장비가 안 켜지는 일을 어떻게 막는가? | nf-02a-backup-upgrade, nf-02b-flash-space-upgrade | IOS 이미지 이름, boot system, 플래시 용량 | 검증+(nf-02a), 검증+(nf-02b-flash-space-upgrade) |
| 3 | [암호 복구와 설정 레지스터](03-password-recovery.md) | 암호도 이미지도 없는 장비의 관리 권한을 어떻게 되찾는가? | nf-03a-password-recovery, nf-03b-switch-password-recovery, nf-03c-rommon-image-restore | ROMMON, 설정 레지스터, 암호 복구, tftpdnld | 검증+(nf-03a), 검증+(nf-03b-switch-password-recovery), 검증+(nf-03c-rommon-image-restore) |
| 4 | [시간과 기록: NTP·Syslog](04-ntp-syslog.md) | 여러 장비의 로그를 한 줄의 시간 순서로 읽으려면 무엇을 맞춰야 하는가? | nf-04a(NTP·Syslog), nf-04b-ntp-hierarchy, nf-04c-syslog-collection | NTP stratum·인증, Syslog 심각도, 타임스탬프 | 검증(nf-04a), 검증+(nf-04b-ntp-hierarchy), 검증+(nf-04c-syslog-collection) |
| 5 | [장비와 이웃 감시: SNMP·CDP·LLDP](05-snmp-discovery.md) | 문서가 없는 망에서 무엇이 어디에 붙어 있는지 어떻게 알아내고 감시하는가? | nf-04a-mgmt-services, nf-05b-neighbor-discovery-docs, nf-05c-snmp-standard | CDP·LLDP, SNMP 커뮤니티·버전·트랩 | 검증(nf-04a), 검증+(nf-05b-neighbor-discovery-docs), 검증+(nf-05c-snmp-standard) / 빈 곳: SNMP 조회·트랩 |
| 6 | [원격 관리: SSH·로컬 AAA·VTY 제한](06-remote-management.md) | 모든 장비에 같은 관리 접속 규칙을 어떻게 적용하고 검사하는가? | nf-06a-ssh-mgmt-access | 관리 VLAN, RSA 키와 SSH v2, 권한 수준, exec-timeout | 검증+(nf-06a-ssh-mgmt-access) |
| 7 | [변경 절차와 문서화](07-change-documentation.md) | 설정을 바꾸고 실패했을 때 되돌릴 수 있게 하는 절차는 무엇인가? | nf-07a-change-window, nf-07b-config-rollback | 변경 관리, 확인 점검표, 되돌리기 계획, 구성도·주소표 | 검증+(nf-07a-change-window), 검증+(nf-07b-config-rollback) / 빈 곳: archive·configure replace |
| 8 | [운영 종합](08-ops-review.md) | 인수 문서 한 장으로 망 전체에 운영 표준을 적용할 수 있는가? | nf-08a-ops-review | 없음(종합) | 검증+(nf-08a-ops-review) |

## 학습 흐름

1~3장은 장비 한 대를 잃지 않는 일이다. 설정 파일(1장), 이미지(2장), 암호(3장)를 차례로 잃어 보고 되살린다. 1장에서 만든 NOC-SRV의 백업 파일이 2·3장의 복구 재료가 된다.
4~5장은 장비 여러 대를 한 화면에서 보는 일이다. 시간을 맞추고 로그를 모은 뒤(4장), 이웃 정보로 구성도를 복원하고 SNMP 감시 설정을 표준화한다(5장).
6장은 관리 접속을 장비 전체에 같은 규칙으로 묶는다. 이후 모든 실습은 SSH로 접속해 작업하는 것을 전제로 한다.
7장은 앞의 기술을 절차로 묶는다. 변경 티켓 하나를 백업 → 변경 → 확인 → 저장 → 되돌리기 계획 순서로 수행한다.
8장은 누리마켓 n2 축소망에 운영 표준 전체를 적용하는 종합 평가다. 끝난 상태가 NG 드릴과 NI 운영 자동화의 출발점이 된다.
