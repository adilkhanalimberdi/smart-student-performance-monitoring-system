# Smart Student Performance Monitoring System

- Adilkhan Kerimshe (240103108)
- Asset Kozhan (240103139)
- Nartay Zhaksybay (240103181)
- Nursat Manarbekuly (240103200)


### Issue Title: [User Story] Dashboard View

**As a** teacher,

**I want to** view a dashboard,

**So I can** see an overview of student performance.

**Stakeholder:** Teacher

**Volatility:** Low

#### Responsibilities

* The dashboard must load and display the overall class performance summary within 3 seconds of login.
* The dashboard must update automatically when new grades are entered into the system.

#### Constraints

* The dashboard must only display data for classes assigned to the logged-in teacher.

---

### Acceptance Criteria (Given/When/Then)

**Scenario 1: View class dashboard**

* **Given** the teacher is logged into the system
* **When** the teacher navigates to the Dashboard page
* **And** the teacher selects a class from their assigned classes
* **Then** the system displays the average grade, attendance rate, and number of at-risk students for that class

**Scenario 2: Dashboard with no data yet**

* **Given** the teacher is logged in and has a newly created class with no grades entered
* **When** the teacher opens the Dashboard
* **Then** the system displays a message indicating no performance data is available yet

---

### Development Tasks

* [ ] **Task (New):** Build the dashboard summary widgets (average grade, at-risk count, attendance rate)
* [ ] **Task (New):** Create the data aggregation service that feeds the dashboard
* [ ] **Task (Verified):** Test dashboard load time under normal class size (30 students)

---

### QA & Test Scripts

**System Tests**

* **(Pass):** Dashboard loads and displays average grades, attendance, and risk summary for all assigned classes.
* **(Fail):** Dashboard shows no data or an error message.
* **(Deferred):** Dashboard loads with partial data due to slow database response.

---

### Strong Passwords Acceptance Criteria (QA Test Cases)

*(Note: You can paste this table directly into a separate GitHub Issue for authentication/security testing)*

| Data | Expected Result | Expected Message |
| --- | --- | --- |
| `Aa9ab$$` | **Fail** | Too short |
| `AAbbCC11` | **Fail** | No special characters |
| `$$$bbb111` | **Fail** | No upper case |
| `AAA%%%1111` | **Fail** | No lower case |
| `AAA%%%%bbbbb` | **Fail** | No numbers |
| `AAAA((((bbbb` | **Fail** | Braket is not a special character |
| `BBBBB}}}hhhh` | **Fail** | Brace is not a special character |
| `256 characters input` | **Fail** | Max password length is 255 |
| `IsThis$AGood11` | **Pass** |  |
| `IsThis~Good11` | **Pass** |  |
