import { useEffect } from "react";
import logo from '/logo.png'
export default function LoadingIcon() {


    return (
        <div className="loading-container" style={{ textAlign: "center", padding: "2rem" }}>
			<img className="loader" src={logo} alt=""/>
        </div>
    );
}
