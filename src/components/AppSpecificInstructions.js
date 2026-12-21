export default function AppSpecificInstructions({ appName }) {
  if (appName === 'circuit') {
    return (
      <div className="app-specific-instructions">
        <h3>About CircuitJS</h3>
        <p>
          CircuitJS is a browser-based circuit simulator for analog and logic circuits.
          The workspace displays your circuit diagram; animated dots indicate current flow.
        </p>
        <h3>Building Circuits</h3>
        <ul>
          <li>Add components from the <strong>Draw</strong> menu, the <strong>right-click context menu</strong> on the canvas, or use the <strong>search button</strong> on the top panel to find them by name.</li>
          <li>Connect components with <strong>Add Wire</strong>. Wires join only at endpoints - crossing wires do not connect automatically. Red dots indicate unconnected terminals.</li>
          <li>Right-click any component to <strong>Edit</strong> its values, <strong>Duplicate</strong>, or <strong>Delete</strong> it.</li>
        </ul>
        <h3>Logic &amp; Measurement</h3>
        <ul>
          <li>For logic circuits, use logic inputs and outputs from the Draw menu. Click a logic input to toggle between <code>L</code> (0) and <code>H</code> (1).</li>
          <li>To set component values (voltage, resistance, etc.), right-click the component and select <strong>Edit</strong>.</li>
          <li>To read a measurement, hover over the component and check the information area at the bottom. Report values exactly in the format the task requires.</li>
        </ul>
        <h3>General Rule</h3>
        <p>
          Follow the task statement exactly: build the requested circuit, set the specified values, wire it correctly, and report the requested output.
        </p>
      </div>
    );
  }

  if (appName === 'flightradar') {
    return (
      <div className="app-specific-instructions">
        <h3>About Flight Radar (Softradar)</h3>
        <p>
          Flight Radar is a browser-based application for tracking, visualizing, and replaying aircraft flight data.
          The workspace displays a map populated with aircraft icons, with tools to search specific flights and adjust historical playback times.
        </p>
        <h3>Navigating &amp; Searching Flights</h3>
        <ul>
          <li>Adjust the temporal state of the map using the <strong>playback controls</strong> and <strong>timeline slider</strong> at the top center of the screen to set the exact UTC time required by your task.</li>
          <li>Locate specific aircraft by typing their callsign or ICAO24 address into the <strong>Search bar</strong> located in the top left corner.</li>
          <li>Selecting an aircraft will highlight its flight path and open a detailed <strong>flight details panel</strong> overlaying the map, showing its route, origin/destination, and current status.</li>
        </ul>
        <h3>Drawing Radius Circles</h3>
        <ul>
          <li>Click the <strong>target icon</strong> (next to the pause button) to open the "Draw Radius Circle" tool.</li>
          <li>Input your target location in the <strong>AIRPORT</strong> field and the distance in the <strong>RADIUS (KM)</strong> field.</li>
          <li>Click <strong>Draw Circle</strong> to display a dashed boundary around the selected airport.</li>
          <li>Use <strong>Clear Circle</strong> in the same menu to remove the boundary.</li>
        </ul>
        <h3>Reading Flight Data &amp; Reporting</h3>
        <ul>
          <li>To find specific telemetry (such as Altitude, Geo Altitude, Ground Speed, or Vertical Rate), scroll to the <strong>Flight Data</strong> section within the selected aircraft's details panel.</li>
          <li>When tasked with comparing multiple flights, search for each callsign sequentially and note the requested metrics from their respective detail panels.</li>
          <li>Enter the extracted data into the required <strong>Result Fields</strong> on the right-hand task panel. Report values exactly in the format the task requires, such as <code>36,824</code>.</li>
        </ul>
        <h3>General Rule</h3>
        <p>
          Follow the task statement exactly: set the playback time to the precise required moment, search for the specified flights, accurately read their flight data panels, and report the requested metrics or comparisons in the exact format provided in the UI.
        </p>
      </div>
    );
  }

  if (appName === 'graph') {
    return (
      <div className="app-specific-instructions">
        <h3>About Agent Graph Studio</h3>
        <p>
          Agent Graph Studio is a web application for designing automation workflows and API-driven agents.
          The workspace displays a visual node-based canvas where you drag, connect, and configure functional nodes to build data pipelines and resilient agent behaviors.
        </p>
        <h3>Building Workflows</h3>
        <ul>
          <li>Start from the <strong>Workflow Hub</strong> to create a new agent workflow from scratch, import/paste a JSON recipe, or pick a pre-built quick start template (e.g., "API Data Pipeline", "Enterprise Data Pipeline").</li>
          <li>Add new steps by searching for the desired node in the left-hand <strong>Nodes</strong> panel and clicking it - the node appears directly on the canvas. Categories include Triggers, Flow control &amp; branching, Data shaping, APIs &amp; connectivity, and Security.</li>
          <li>Select any node on the canvas to open the <strong>Node Properties Editor</strong> on the right, where you can adjust parameters and edit advanced JSON configuration.</li>
        </ul>
        <h3>Connecting &amp; Editing Edges</h3>
        <ul>
          <li>Define the flow of execution by connecting nodes: click and drag from the <strong>output port</strong> (right side) of a preceding node to the <strong>input port</strong> (left side) of a subsequent node.</li>
          <li>To break a connection, select the edge on the canvas to open its menu in the right-hand panel, then click <strong>Delete edge</strong>.</li>
        </ul>
        <h3>General Rule</h3>
        <p>
          Follow the task statement exactly. Only perform actions necessary to complete the requested task - do not add, remove, or reconfigure unrelated nodes or edges.
        </p>
      </div>
    );
  }

  if (appName === 'clone3d') {
    return (
      <div className="app-specific-instructions">
        <h3>About SuperSplat Editor</h3>
        <p>
          SuperSplat Editor is a web application for viewing and manipulating 3D scenes to complete objective-based tasks.
          The workspace includes a central 3D viewport, a scene hierarchy panel on the left, an inspector panel on the right, and a task prompt sidebar.
        </p>
        <h3>Selecting &amp; Navigating Objects</h3>
        <ul>
          <li>Browse and open pre-configured environments (e.g., "Four Objects Scene", "Basic Shapes") from the <strong>Scene Management Dashboard</strong> home screen.</li>
          <li>Use the <strong>Scene Hierarchy Panel</strong> on the left to see all active objects in the current 3D space and locate specific items.</li>
          <li>Select an object by clicking it in the 3D viewport or in the Scene list. The Inspector panel stays blank ("No object selected") until an object is actively selected, and updates immediately when you select a different one.</li>
        </ul>
        <h3>Modifying Objects</h3>
        <ul>
          <li>Use the <strong>Inspector Panel</strong> on the right to modify the selected object's <strong>Name</strong>, <strong>Transform</strong> (Position, Rotation, Scale across X, Y, Z), and <strong>Appearance</strong> (Color, Opacity, Wireframe toggle).</li>
          <li>Structural and aesthetic changes are made by typing specific numeric values directly into the input fields - do not rely on visual dragging in the viewport.</li>
          <li>Use the <strong>Precise Color Picker</strong> to alter object colors with either an exact HEX code or specific RGB integer values (0-255).</li>
        </ul>
        <h3>General Rule</h3>
        <p>
          Follow the task statement exactly. Only perform actions necessary to complete the requested task - do not change properties or objects that the task does not mention.
        </p>
      </div>
    );
  }

  if (appName === 'voidcut') {
    return (
      <div className="app-specific-instructions">
        <h3>About Voidcut</h3>
        <p>
          Voidcut is a browser-based video editor for arranging and editing video, audio, and text.
          The workspace includes a media panel on the left, a preview player in the center, and a timeline at the bottom.
        </p>
        <h3>Editing Videos</h3>
        <ul>
          <li>Add media with <strong>Upload Media</strong> or use the <strong>Sample media</strong> dropdown to insert built-in clips. Drag media from the left panel onto the timeline to start editing.</li>
          <li>Use the timeline tools to <strong>Delete</strong>, <strong>Split</strong>, or <strong>Duplicate</strong> selected clips. Turn <strong>Snap</strong> on or off to help align clips cleanly.</li>
          <li>Use the <strong>T</strong> tool to add text blocks, then edit them with <strong>Edit Text Block</strong>. Use <strong>Add Effects</strong> to apply effects and <strong>Tweak Selected Effect</strong> to adjust them.</li>
        </ul>
        <h3>Playback &amp; Export</h3>
        <ul>
          <li>Use the playback controls below the preview to move through the project frame by frame or play it normally.</li>
          <li>Use <strong>Zoom In</strong>, <strong>Zoom Out</strong>, and <strong>Fit To Screen</strong> to adjust the timeline view.</li>
          <li>When the edit is finished, click <strong>Export</strong> to render the final video.</li>
        </ul>
      </div>
    );
  }

  return null;
}
